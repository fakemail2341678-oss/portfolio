import "@tanstack/react-start/server-only";
import { STATIC_PAGE_CSP } from "@/lib/http/csp";
import { workerCaches } from "@/lib/pwa/caches";
import { PUSH_HANDLERS } from "../push/worker";

/**
 * The service worker of an installable section (decision 0470): Taskline, Kharcha, Chaal and
 * /apps, one per language, served at the section's own path (src/server/routes/app-worker.ts),
 * so its scope is that section's pages in that language.
 *
 * - **Install:** saves the section's shell (vite/pwa-build.ts), each file on its own, so a file
 *   that fails leaves the worker installed: it also carries push (src/server/push/worker.ts).
 * - **Activate:** turns on navigation preload, deletes this worker's caches of other builds and
 *   takes the open pages.
 * - **Pages, network first:** a page comes from the network; a whole HTML answer (200, not
 *   `no-store`) is saved, the newest 30 kept. With no network, the saved copy, or the offline page
 *   in the worker's language. Saved pages are the signed-in person's: the browser deletes them
 *   on sign-out and when someone else signs in (src/lib/pwa/browser.ts).
 * - **Hashed files, cache first:** a file under the build's folder is never changed, so the saved
 *   one answers and a new one is saved as it is fetched.
 * - Everything else (server functions, APIs, other sites) goes to the network untouched.
 *
 * The offline page answers 200: only the worker serves it, and a 503 would put an error in the
 * console of every page viewed offline.
 *
 * **A new build waits** (decision 0471): its worker installs beside the running one and takes over
 * when every page of the old one is closed, or when a page asks it to (`{ type: "skip-waiting" }`,
 * sent by the page's "Reload" toast, src/lib/pwa/browser.ts). The first worker of a device has
 * none to wait for and takes the open pages at once.
 */
export type AppWorkerSpec = {
	/** Its scope: the section's path (`/ne/app/kharcha`). */
	scope: string;
	/** The client build's id; null where there is none (dev, tests): the worker then only shows pushes. */
	build: string | null;
	/** Where the build's hashed files are served (`/assets/`). */
	assets: string;
	/** The files it saves when it installs. */
	shell: ReadonlyArray<string>;
	/** The page shown for a page neither reachable nor saved, in the worker's language. */
	offline: string;
};

/** How many pages a worker keeps; the least recently fetched goes first. */
const KEPT_PAGES = 30;

const LIFECYCLE = `self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
`;

const CACHING = `self.addEventListener("install", (event) => {
	event.waitUntil(
		caches.open(FILES).then((cache) => Promise.all(SHELL.map((url) => cache.add(url).catch(() => undefined)))),
	);
});

self.addEventListener("activate", (event) => {
	event.waitUntil(
		(async () => {
			if (self.registration.navigationPreload) await self.registration.navigationPreload.enable().catch(() => undefined);
			const names = await caches.keys();
			await Promise.all(
				names.filter((name) => name.startsWith(OWN) && name !== FILES && name !== PAGES).map((name) => caches.delete(name)),
			);
			await self.clients.claim();
		})(),
	);
});

self.addEventListener("message", (event) => {
	if (event.data && event.data.type === "skip-waiting") self.skipWaiting();
});

const offline = () =>
	new Response(OFFLINE, {
		headers: { "content-type": "text/html; charset=utf-8", "content-security-policy": OFFLINE_CSP, "cache-control": "no-store" },
	});

const savable = (response) =>
	response.status === 200 &&
	response.type === "basic" &&
	(response.headers.get("content-type") || "").startsWith("text/html") &&
	!/no-store/i.test(response.headers.get("cache-control") || "");

const keep = async (url, response) => {
	const cache = await caches.open(PAGES);
	await cache.put(url, response);
	const saved = await cache.keys();
	await Promise.all(saved.slice(0, Math.max(0, saved.length - KEPT_PAGES)).map((request) => cache.delete(request)));
};

const page = async (event) => {
	try {
		const response = (await event.preloadResponse) || (await fetch(event.request));
		if (savable(response)) event.waitUntil(keep(event.request.url, response.clone()).catch(() => undefined));
		return response;
	} catch {
		const saved = await caches.open(PAGES).then((cache) => cache.match(event.request.url, { ignoreVary: true }));
		return saved || offline();
	}
};

const file = async (event) => {
	const cache = await caches.open(FILES);
	const saved = await cache.match(event.request, { ignoreVary: true });
	if (saved) return saved;
	const response = await fetch(event.request);
	if (response.status === 200 && response.type === "basic") {
		event.waitUntil(cache.put(event.request, response.clone()).catch(() => undefined));
	}
	return response;
};

self.addEventListener("fetch", (event) => {
	const request = event.request;
	if (request.method !== "GET" || request.headers.has("range")) return;
	const url = new URL(request.url);
	if (url.origin !== self.location.origin) return;
	if (request.mode === "navigate") event.respondWith(page(event));
	else if (url.pathname.startsWith(ASSETS)) event.respondWith(file(event));
});
`;

/** The worker's script. */
export function appWorker({ scope, build, assets, shell, offline }: AppWorkerSpec): string {
	if (build === null) return `"use strict";\n${LIFECYCLE}\n${PUSH_HANDLERS}`;
	const caches = workerCaches(scope, build);
	const constants = {
		SHELL: shell,
		ASSETS: assets,
		OWN: caches.own,
		FILES: caches.files,
		PAGES: caches.pages,
		KEPT_PAGES,
		OFFLINE: offline,
		OFFLINE_CSP: STATIC_PAGE_CSP,
	};
	const declarations = Object.entries(constants)
		.map(([name, value]) => `const ${name} = ${JSON.stringify(value)};`)
		.join("\n");
	return `"use strict";\n${declarations}\n\n${CACHING}\n${PUSH_HANDLERS}`;
}
