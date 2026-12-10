import { workerScope } from "@/lib/pwa/browser";
import { trustedScriptUrl } from "@/lib/trusted-types";
import type { PushSubscriptionInput } from "./schema";

/**
 * Web push in the browser (decision 0380): a product's own service worker (`/app/<product>/sw.js`,
 * scoped to its folder, so never the root scope Monetag's worker uses in Marquee; the same worker
 * keeps the product's shell and pages, decision 0470) and this
 * device's subscription through it. The settings page's `PushSwitch` calls these; the server
 * stores what `subscribePush` returns.
 */

/** Whether this browser can take push on this page. Safari on an iPhone or iPad can only in an installed web app. */
export const pushSupported = (): boolean =>
	typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** What the person said about notifications from this site: "default" (not asked), "granted" or "denied". */
export const pushPermission = (): NotificationPermission =>
	typeof Notification === "undefined" ? "default" : Notification.permission;

/** A worker's scope: the folder its script is in, as an absolute URL. */
const scopeOf = (worker: string) => new URL(workerScope(worker), window.location.href).href;

/** The worker's own registration, or undefined (another worker's wider scope doesn't count). */
async function registrationOf(worker: string): Promise<ServiceWorkerRegistration | undefined> {
	const scope = scopeOf(worker);
	const registration = await navigator.serviceWorker.getRegistration(scope);
	return registration?.scope === scope ? registration : undefined;
}

/** Resolves once the registration has an active worker: only an active one can subscribe. */
const activated = (registration: ServiceWorkerRegistration) =>
	new Promise<void>((resolve, reject) => {
		if (registration.active) return resolve();
		const worker = registration.installing ?? registration.waiting;
		if (!worker) return reject(new Error("The push worker didn't install."));
		worker.addEventListener("statechange", () => {
			if (worker.state === "activated") resolve();
			if (worker.state === "redundant") reject(new Error("The push worker didn't install."));
		});
	});

/** The key in the bytes `pushManager.subscribe` takes (from unpadded base64url). */
const keyBytes = (key: string): Uint8Array<ArrayBuffer> => {
	const base64 = key.replaceAll("-", "+").replaceAll("_", "/");
	const binary = atob(base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "="));
	return Uint8Array.from(binary, (char) => char.charCodeAt(0));
};

/** Whether a subscription was made with `key` (a new server key ends the old subscriptions). */
const madeWith = (subscription: PushSubscription, key: string) => {
	const own = subscription.options.applicationServerKey;
	if (!own) return false;
	const wanted = keyBytes(key);
	const have = new Uint8Array(own);
	return have.length === wanted.length && have.every((byte, index) => byte === wanted[index]);
};

/** This device's subscription through `worker`, or null. Registers nothing and asks nothing. */
export async function currentPushSubscription(worker: string): Promise<PushSubscription | null> {
	if (!pushSupported()) return null;
	const registration = await registrationOf(worker);
	return registration ? registration.pushManager.getSubscription() : null;
}

/**
 * Asks for permission (once: the browser remembers the answer), registers the worker and
 * subscribes this device with the server's public key. Returns what the server stores, or null
 * when the person didn't allow notifications.
 */
export async function subscribePush(worker: string, key: string): Promise<PushSubscriptionInput | null> {
	if ((await Notification.requestPermission()) !== "granted") return null;
	const registration =
		(await registrationOf(worker)) ??
		(await navigator.serviceWorker.register(trustedScriptUrl(worker), { scope: scopeOf(worker) }));
	await activated(registration);
	let subscription = await registration.pushManager.getSubscription();
	if (subscription && !madeWith(subscription, key)) {
		await subscription.unsubscribe();
		subscription = null;
	}
	subscription ??= await registration.pushManager.subscribe({
		userVisibleOnly: true,
		applicationServerKey: keyBytes(key),
	});
	const { endpoint, keys } = subscription.toJSON();
	return { endpoint: endpoint ?? subscription.endpoint, keys: { p256dh: keys?.p256dh ?? "", auth: keys?.auth ?? "" } };
}
