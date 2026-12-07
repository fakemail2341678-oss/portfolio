import "@tanstack/react-start/server-only";

/**
 * The service worker a product registers for push (decision 0380), served at
 * `/app/<product>/sw.js` (src/server/routes/push-worker.ts), so its scope is that product's
 * pages and never Marquee's, where Monetag's worker sits at the root (decision 0301).
 *
 * It does two things and nothing else: shows each push (`PushMessage`, src/lib/push/schema.ts)
 * as a notification, a newer one with the same tag replacing the older one; and on a click
 * focuses the tab already on that page, or opens it. It has no fetch handler: it caches
 * nothing and every page loads from the network as before. A link that isn't this site's
 * opens the product's start instead.
 */
export const PUSH_WORKER = `"use strict";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

const text = (value) => (typeof value === "string" ? value : undefined);

self.addEventListener("push", (event) => {
	let message = {};
	try {
		message = event.data ? event.data.json() : {};
	} catch {
		message = {};
	}
	event.waitUntil(
		self.registration.showNotification(text(message.title) ?? self.location.hostname, {
			body: text(message.body),
			tag: text(message.tag),
			icon: text(message.icon),
			lang: text(message.lang),
			data: { url: text(message.url) },
		}),
	);
});

self.addEventListener("notificationclick", (event) => {
	event.notification.close();
	const scope = self.registration.scope;
	let target = new URL(scope);
	try {
		const url = new URL(text(event.notification.data && event.notification.data.url) ?? scope, scope);
		if (url.origin === self.location.origin) target = url;
	} catch {}
	event.waitUntil(
		self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
			const open = windows.find((client) => client.url === target.href);
			return open ? open.focus() : self.clients.openWindow(target.href);
		}),
	);
});
`;
