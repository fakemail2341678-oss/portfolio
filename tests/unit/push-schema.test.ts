import { describe, expect, it } from "vitest";
import { isPushEndpoint, pushSubscriptionInputSchema } from "@/lib/push/schema";

/** Which endpoints the server will ever post to (decision 0380): the browsers' push services, nothing else. */
describe("isPushEndpoint", () => {
	it("takes the push services of Chrome, Firefox, Safari and Edge", () => {
		for (const endpoint of [
			"https://fcm.googleapis.com/fcm/send/abc:def",
			"https://updates.push.services.mozilla.com/wpush/v2/gAAAA",
			"https://web.push.apple.com/QGuQyavXutnMH",
			"https://wns2-par02p.notify.windows.com/w/?token=BQYAAA",
		]) {
			expect(isPushEndpoint(endpoint), endpoint).toBe(true);
		}
	});

	it("refuses anything else: another host, http, a port, credentials, a look-alike", () => {
		for (const endpoint of [
			"https://169.254.169.254/latest/meta-data",
			"http://fcm.googleapis.com/fcm/send/abc",
			"https://fcm.googleapis.com:8443/fcm/send/abc",
			"https://user:pass@fcm.googleapis.com/fcm/send/abc",
			"https://fcm.googleapis.com.evil.example/fcm/send/abc",
			"https://notify.windows.com/w/",
			"https://notify.windows.com.evil.example/w/",
			"https://evilnotify.windows.com.example/w/",
			"not a url",
		]) {
			expect(isPushEndpoint(endpoint), endpoint).toBe(false);
		}
	});
});

describe("pushSubscriptionInputSchema", () => {
	const keys = { p256dh: `B${"A".repeat(86)}`, auth: "A".repeat(22) };

	it("takes a browser's subscription JSON, endpoint and keys only", () => {
		const input = { endpoint: "https://web.push.apple.com/x", keys };
		expect(pushSubscriptionInputSchema.parse(input)).toEqual(input);
		expect(pushSubscriptionInputSchema.safeParse({ ...input, expirationTime: null }).success).toBe(false);
	});

	it("refuses keys of the wrong size or alphabet, and an endpoint off the list", () => {
		const endpoint = "https://web.push.apple.com/x";
		expect(pushSubscriptionInputSchema.safeParse({ endpoint, keys: { ...keys, auth: "short" } }).success).toBe(false);
		expect(
			pushSubscriptionInputSchema.safeParse({ endpoint, keys: { ...keys, p256dh: `${"A".repeat(86)}=` } }).success,
		).toBe(false);
		expect(pushSubscriptionInputSchema.safeParse({ endpoint: "https://example.com/x", keys }).success).toBe(false);
	});
});
