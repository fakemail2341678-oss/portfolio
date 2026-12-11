import { trustedScriptUrl } from "@/lib/trusted-types";
import { isPrivateCache } from "./caches";

/**
 * An installable section's service worker in the browser (decision 0470): registered at the
 * section's own path once the page is idle, and the pages it saved deleted when the person they
 * were saved for is no longer the one signed in.
 */

/**
 * A worker's scope: its folder without the closing slash (`/ne/app/kharcha` for
 * `/ne/app/kharcha/sw.js`), so it covers the section's own start page (`/app/kharcha`, the
 * manifest's `start_url`) as well as the pages under it. The worker's answer allows it
 * (`Service-Worker-Allowed`).
 */
export const workerScope = (worker: string): string => worker.slice(0, worker.lastIndexOf("/"));

/** Registers `worker`, first removing a registration of it at its folder with the slash (the push worker's scope before 0470). */
async function register(worker: string): Promise<ServiceWorkerRegistration> {
	const scope = workerScope(worker);
	const old = await navigator.serviceWorker.getRegistration(`${scope}/`);
	if (old && new URL(old.scope).pathname === `${scope}/`) await old.unregister();
	return navigator.serviceWorker.register(trustedScriptUrl(worker), { scope });
}

/** How long an open page waits before asking the server again for a newer worker. */
const UPDATE_CHECK_MS = 60 * 60 * 1000;

/**
 * Calls `onWaiting` with a new build's worker once it has installed and waits for this page's
 * worker to let go (decision 0471): at once if one is already waiting, or when one finishes
 * installing. A page no worker controls yet is the device's first install, which takes over by
 * itself, so it is never told. A page left open asks for a newer worker when it is shown again,
 * at most once an hour. Returns what stops watching.
 */
function watchForUpdate(
	registration: ServiceWorkerRegistration,
	onWaiting: (worker: ServiceWorker) => void,
): () => void {
	const tell = (worker: ServiceWorker | null) => {
		if (worker && navigator.serviceWorker.controller) onWaiting(worker);
	};
	tell(registration.waiting);
	const found = () => {
		const installing = registration.installing;
		installing?.addEventListener("statechange", () => {
			if (installing.state === "installed") tell(installing);
		});
	};
	let checked = Date.now();
	const shown = () => {
		if (document.visibilityState !== "visible" || Date.now() - checked < UPDATE_CHECK_MS) return;
		checked = Date.now();
		registration.update().catch(() => undefined);
	};
	registration.addEventListener("updatefound", found);
	document.addEventListener("visibilitychange", shown);
	return () => {
		registration.removeEventListener("updatefound", found);
		document.removeEventListener("visibilitychange", shown);
	};
}

/**
 * Lets the waiting `worker` take over, then reloads the page once it has, so the page and its
 * worker are the same build again.
 */
export function activateWaiting(worker: ServiceWorker): void {
	navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload(), { once: true });
	worker.postMessage({ type: "skip-waiting" });
}

/**
 * Registers `worker` once the page is idle, so it never competes with the page's own work, and
 * calls `onWaiting` when a new build of it waits to take over. Returns what cancels a
 * registration not made yet and stops watching. A failure is left alone: the page works the
 * same without the worker, and the CSP reports a refusal.
 */
export function registerWhenIdle(worker: string, onWaiting: (waiting: ServiceWorker) => void): () => void {
	if (!("serviceWorker" in navigator)) return () => undefined;
	let stopped = false;
	let stopWatching: () => void = () => undefined;
	const start = () => {
		register(worker)
			.then((registration) => {
				if (!stopped) stopWatching = watchForUpdate(registration, onWaiting);
			})
			.catch(() => undefined);
	};
	if ("requestIdleCallback" in window) {
		const handle = window.requestIdleCallback(start, { timeout: 5000 });
		return () => {
			stopped = true;
			window.cancelIdleCallback(handle);
			stopWatching();
		};
	}
	// timer: Safari has no requestIdleCallback, so it waits until the page has painted.
	const timer = setTimeout(start, 2000);
	return () => {
		stopped = true;
		clearTimeout(timer);
		stopWatching();
	};
}

/** Chromium's install prompt event (not in TypeScript's DOM types). */
export type InstallPrompt = Event & {
	prompt(): Promise<void>;
	readonly userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

/** Where a section whose install offer was turned down is remembered. */
const DECLINED_KEY = "app-install-declined";

const declinedScopes = (): string[] => {
	try {
		const value: unknown = JSON.parse(localStorage.getItem(DECLINED_KEY) ?? "[]");
		return Array.isArray(value) ? value.filter((scope): scope is string => typeof scope === "string") : [];
	} catch {
		return [];
	}
};

/** Remembers that the install offer of the section at `scope` was turned down on this device. */
export function declineInstall(scope: string): void {
	try {
		localStorage.setItem(DECLINED_KEY, JSON.stringify([...new Set([...declinedScopes(), scope])]));
	} catch {
		// Storage refused: the offer comes back on the next visit.
	}
}

/**
 * Calls `onPrompt` when the browser offers to install the section at `scope` (Chromium's
 * `beforeinstallprompt`), holding the browser's own banner back so the page offers it instead
 * (decision 0471). A section whose offer was turned down on this device is not offered again;
 * the browser's menu still installs it. Returns what stops listening.
 */
export function onInstallPrompt(scope: string, onPrompt: (prompt: InstallPrompt) => void): () => void {
	const listener = (event: Event) => {
		if (declinedScopes().includes(scope)) return;
		event.preventDefault();
		onPrompt(event as InstallPrompt);
	};
	window.addEventListener("beforeinstallprompt", listener);
	return () => window.removeEventListener("beforeinstallprompt", listener);
}

/** Deletes every page and read a section's worker saved on this device (decision 0472). */
async function clearSavedPages(): Promise<void> {
	if (typeof caches === "undefined") return;
	const names = await caches.keys().catch(() => []);
	await Promise.all(names.filter(isPrivateCache).map((name) => caches.delete(name)));
}

/** Empties the outbox, loaded only then: most pages never open it. */
async function clearKeptWrites(): Promise<void> {
	try {
		const { clearOutbox } = await import("../crud/outbox");
		await clearOutbox();
	} catch {
		// Its file didn't load: only the signed-in user's writes are ever sent or shown, and the next to sign in drops the rest.
	}
}

/**
 * Deletes what this device keeps of the person: the pages and reads a section's worker saved
 * (decision 0472) and the writes kept to send (the outbox, decision 0474). Signing out and
 * deleting the account call it.
 */
export async function clearSavedData(): Promise<void> {
	await Promise.all([clearSavedPages(), clearKeptWrites()]);
}

/** Who the saved pages and reads belong to: the id of the user signed in when they were saved, "" for no one. */
const OWNER_KEY = "app-worker-owner";

/**
 * Deletes the saved pages and reads when `owner` (the signed-in user's id, "" for no one) is not the person
 * they were saved for: a session that ended without signing out, then someone else signing in.
 * Signing out deletes them too (useSignOut). Kept writes stay: a session that ended keeps its
 * person's for their next sign-in, and `useOutbox` drops another person's (decision 0474).
 */
export async function keepSavedFor(owner: string): Promise<void> {
	let saved: string | null;
	try {
		saved = localStorage.getItem(OWNER_KEY);
	} catch {
		// Storage refused: whose pages they are can't be known, so none is kept.
		await clearSavedPages();
		return;
	}
	if (saved === owner) return;
	await clearSavedPages();
	try {
		localStorage.setItem(OWNER_KEY, owner);
	} catch {
		// Storage refused (a private window's quota): the pages are already gone.
	}
}
