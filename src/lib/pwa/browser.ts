import { trustedScriptUrl } from "@/lib/trusted-types";
import { isPagesCache } from "./caches";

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
async function register(worker: string): Promise<void> {
	const scope = workerScope(worker);
	const old = await navigator.serviceWorker.getRegistration(`${scope}/`);
	if (old && new URL(old.scope).pathname === `${scope}/`) await old.unregister();
	await navigator.serviceWorker.register(trustedScriptUrl(worker), { scope });
}

/**
 * Registers `worker` once the page is idle, so it never competes with the page's own work.
 * Returns what cancels a registration not made yet. A failure is left alone: the page works the
 * same without the worker, and the CSP reports a refusal.
 */
export function registerWhenIdle(worker: string): () => void {
	if (!("serviceWorker" in navigator)) return () => undefined;
	const start = () => {
		register(worker).catch(() => undefined);
	};
	if ("requestIdleCallback" in window) {
		const handle = window.requestIdleCallback(start, { timeout: 5000 });
		return () => window.cancelIdleCallback(handle);
	}
	// timer: Safari has no requestIdleCallback, so it waits until the page has painted.
	const timer = setTimeout(start, 2000);
	return () => clearTimeout(timer);
}

/** Deletes every page a section's worker saved on this device. */
export async function clearSavedPages(): Promise<void> {
	if (typeof caches === "undefined") return;
	const names = await caches.keys().catch(() => []);
	await Promise.all(names.filter(isPagesCache).map((name) => caches.delete(name)));
}

/** Who the saved pages belong to: the id of the user signed in when they were saved, "" for no one. */
const OWNER_KEY = "app-worker-owner";

/**
 * Deletes the saved pages when `owner` (the signed-in user's id, "" for no one) is not the person
 * they were saved for: a session that ended without signing out, then someone else signing in.
 * Signing out deletes them too (useSignOut).
 */
export async function keepPagesFor(owner: string): Promise<void> {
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
