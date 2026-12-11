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
 * - **Fixed files, cache first** (decision 0472): files outside the build a section needs offline
 *   (Chaal's engine, pieces and sounds), saved at install with the shell. A request for part of one
 *   (a sound's `Range`) gets that part of the saved copy.
 * - **Reads, network first** (decision 0472): the server functions the section names (a GET to
 *   `/_serverFn/<id>`) are saved as they answer, the newest 60, and answer from there when the
 *   network is gone, so a page opened offline still has the session and the section's data. Like
 *   the pages, they are the signed-in person's.
 * - Everything else (other server functions, APIs, other sites) goes to the network untouched.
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
	/** Files outside the build it saves when it installs and answers from its cache (Chaal's engine). */
	fixed?: ReadonlyArray<string>;
	/** Where server functions are called (`/_serverFn/`). */
	serverFns?: string;
	/** The ids of the server functions whose answers it keeps for when the network is gone. */
	reads?: ReadonlyArray<string>;
	/** The page shown for a page neither reachable nor saved, in the worker's language. */
	offline: string;
};

/** How many pages a worker keeps; the least recently fetched goes first. */
const KEPT_PAGES = 30;

/** How many reads a worker keeps (one per function and input); the least recently fetched goes first. */
const KEPT_READS = 60;

const LIFECYCLE = `self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
`;

const CACHING = `self.addEventListener("install", (event) => {
	event.waitUntil(
		caches
			.open(FILES)
			.then((cache) => Promise.all([...SHELL, ...FIXED].map((url) => cache.add(url).catch(() => undefined)))),
	);
});

self.addEventListener("activate", (event) => {
	event.waitUntil(
		(async () => {
			if (self.registration.navigationPreload) await self.registration.navigationPreload.enable().catch(() => undefined);
			const names = await caches.keys();
			await Promise.all(
				names
					.filter((name) => name.startsWith(OWN) && name !== FILES && name !== PAGES && name !== READS)
					.map((name) => caches.delete(name)),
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

const keep = async (name, kept, url, response) => {
	const cache = await caches.open(name);
	await cache.delete(url);
	await cache.put(url, response);
	const saved = await cache.keys();
	await Promise.all(saved.slice(0, Math.max(0, saved.length - kept)).map((request) => cache.delete(request)));
};

const page = async (event) => {
	try {
		const response = (await event.preloadResponse) || (await fetch(event.request));
		if (savable(response)) event.waitUntil(keep(PAGES, KEPT_PAGES, event.request.url, response.clone()).catch(() => undefined));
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

// The part of a saved file a Range header asks for (a media element asks for "bytes=0-").
const part = async (range, saved) => {
	const asked = /^bytes=([0-9]+)-([0-9]*)$/.exec(range);
	if (!asked) return saved;
	const body = await saved.blob();
	const start = Number(asked[1]);
	const end = asked[2] ? Math.min(Number(asked[2]), body.size - 1) : body.size - 1;
	if (start > end) return new Response(null, { status: 416, headers: { "content-range": "bytes */" + body.size } });
	const headers = new Headers(saved.headers);
	headers.set("content-range", "bytes " + start + "-" + end + "/" + body.size);
	headers.set("content-length", String(end - start + 1));
	return new Response(body.slice(start, end + 1), { status: 206, headers });
};

const fixedFile = async (event) => {
	const saved = await caches.open(FILES).then((cache) => cache.match(event.request.url, { ignoreVary: true }));
	if (!saved) return fetch(event.request);
	const range = event.request.headers.get("range");
	return range ? part(range, saved) : saved;
};

const read = async (event) => {
	try {
		const response = await fetch(event.request);
		if (response.status === 200 && response.type === "basic") {
			event.waitUntil(keep(READS, KEPT_READS, event.request.url, response.clone()).catch(() => undefined));
		}
		return response;
	} catch (error) {
		const saved = await caches.open(READS).then((cache) => cache.match(event.request.url, { ignoreVary: true }));
		if (saved) return saved;
		throw error;
	}
};

const fixed = new Set(FIXED);
const reads = new Set(READ_IDS);

self.addEventListener("fetch", (event) => {
	const request = event.request;
	if (request.method !== "GET") return;
	const url = new URL(request.url);
	if (url.origin !== self.location.origin) return;
	if (fixed.has(url.pathname)) event.respondWith(fixedFile(event));
	else if (request.headers.has("range")) return;
	else if (request.mode === "navigate") event.respondWith(page(event));
	else if (url.pathname.startsWith(ASSETS)) event.respondWith(file(event));
	else if (url.pathname.startsWith(SERVER_FNS) && reads.has(url.pathname.slice(SERVER_FNS.length))) event.respondWith(read(event));
});
`;

/** The worker's script. */
export function appWorker({
	scope,
	build,
	assets,
	shell,
	fixed = [],
	serverFns = "/_serverFn/",
	reads = [],
	offline,
}: AppWorkerSpec): string {
	if (build === null) return `"use strict";\n${LIFECYCLE}\n${PUSH_HANDLERS}`;
	const caches = workerCaches(scope, build);
	const constants = {
		SHELL: shell,
		FIXED: fixed,
		ASSETS: assets,
		SERVER_FNS: serverFns,
		READ_IDS: reads,
		OWN: caches.own,
		FILES: caches.files,
		PAGES: caches.pages,
		READS: caches.reads,
		KEPT_PAGES,
		KEPT_READS,
		OFFLINE: offline,
		OFFLINE_CSP: STATIC_PAGE_CSP,
	};
	const declarations = Object.entries(constants)
		.map(([name, value]) => `const ${name} = ${JSON.stringify(value)};`)
		.join("\n");
	return `"use strict";\n${declarations}\n\n${CACHING}\n${PUSH_HANDLERS}`;
}
