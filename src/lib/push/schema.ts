import { z } from "zod";

/**
 * Web push's shapes (decision 0380), shared by the browser that subscribes and the server
 * that stores and sends: what a subscription sends, what a push carries, and which push
 * services may be sent to.
 */

/**
 * The push services browsers subscribe through: Chrome, Opera and Samsung Internet (Google's
 * FCM), Firefox (Mozilla's autopush), Safari (Apple), Edge (Windows' WNS, a host per region).
 * The server only ever posts to an endpoint on one of them, so a made-up endpoint can't point
 * it at another machine.
 */
const PUSH_HOSTS = ["fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com"] as const;
const PUSH_HOST_SUFFIXES = [".notify.windows.com"] as const;

/** Whether `endpoint` is an https URL on a known push service, with no port or credentials. */
export function isPushEndpoint(endpoint: string): boolean {
	let url: URL;
	try {
		url = new URL(endpoint);
	} catch {
		return false;
	}
	if (url.protocol !== "https:" || url.port !== "" || url.username !== "" || url.password !== "") return false;
	const host = url.hostname;
	return (
		PUSH_HOSTS.some((each) => host === each) ||
		PUSH_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix) && host.length > suffix.length)
	);
}

/** A subscription's endpoint: on a known push service, at most 2,048 characters. */
const endpoint = z.string().max(2048).refine(isPushEndpoint, "Not a push service's endpoint.");

/** A key as `PushSubscription.toJSON()` writes it: unpadded base64url. */
const base64url = (min: number, max: number) =>
	z
		.string()
		.min(min)
		.max(max)
		.regex(/^[A-Za-z0-9_-]+$/);

/** What the browser sends to turn push on for this device: its `PushSubscription.toJSON()`, endpoint and keys. */
export const pushSubscriptionInputSchema = z.strictObject({
	endpoint,
	keys: z.strictObject({
		// A P-256 public key, uncompressed (65 bytes), and a 16-byte secret.
		p256dh: base64url(86, 88),
		auth: base64url(21, 24),
	}),
});
/** A device's subscription as the server stores it. */
export type PushSubscriptionInput = z.infer<typeof pushSubscriptionInputSchema>;

/** Turning push off for one device: the endpoint it had. */
export const pushEndpointInputSchema = z.strictObject({ endpoint: z.string().max(2048) });
/** The device whose push goes off. */
export type PushEndpointInput = z.infer<typeof pushEndpointInputSchema>;

/**
 * What a notification settings page needs to offer push: the server's public key (null when
 * push isn't set up, or not for this caller: a guest) and the endpoints this sign-in turned
 * on, which say whether this device's subscription is still the server's.
 */
export type PushSettings = { key: string | null; endpoints: string[] };

/** One push, as the service worker shows it (src/server/push/worker.ts). */
export type PushMessage = {
	title: string;
	body: string;
	/** Where a click goes: a path on this site, in the recipient's language. */
	url: string;
	/** A newer push with the same tag replaces the older one on the device, silently. */
	tag: string;
	icon?: string;
	lang?: string;
};
