import { createECDH, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { generateVAPIDKeys } from "web-push";
import type { PushMessage } from "@/lib/push/schema";
import { pushSubscription, session, user } from "@/server/db/schema";
import {
	addPushSubscription,
	getPushSettings,
	type PushServices,
	removePushSubscription,
	sendPush,
	type VapidKeys,
} from "@/server/push/service";
import { code } from "../utils/outcome";
import { createTestDb } from "../utils/test-db";

/**
 * Web push (decision 0380): subscriptions belong to a sign-in, a browser's row is taken over
 * by whoever turns push on there last, guests and impersonators can't subscribe, and a push is
 * encrypted, signed and sent only to live sign-ins, the gone ones forgotten.
 */

const env = await createTestDb();
const { db } = env;
afterAll(() => env.close());

const vapid: VapidKeys = { ...generateVAPIDKeys(), subject: "mailto:push@example.com" };
const now = new Date("2026-12-05T10:00:00Z");

/** A browser's subscription: a real P-256 key and secret, so a push can be encrypted to it. */
const device = (endpoint: string) => {
	const curve = createECDH("prime256v1");
	curve.generateKeys();
	return {
		endpoint,
		keys: { p256dh: curve.getPublicKey().toString("base64url"), auth: randomBytes(16).toString("base64url") },
	};
};

const ENDPOINT = (name: string) => `https://fcm.googleapis.com/fcm/send/${name}`;

/** `userId` signed in as session `sessionId` (ending at `ends`). */
const as = (userId: string, sessionId: string, options: Partial<PushServices> = {}): PushServices => ({
	db,
	user: { id: userId, isGuest: userId === "guest", permissions: [] },
	sessionRow: { id: sessionId, impersonatedBy: null },
	vapid,
	...options,
});

beforeEach(async () => {
	await env.reset();
	await db.insert(user).values([
		{ id: "ann", name: "Ann", email: "ann@example.com" },
		{ id: "bob", name: "Bob", email: "bob@example.com" },
		{ id: "guest", name: "Guest", email: "guest@anonymous.placeholder.invalid", isAnonymous: true },
	]);
	const ends = (hours: number) => new Date(now.getTime() + hours * 3_600_000);
	await db.insert(session).values(
		[
			["ann-phone", "ann", ends(24)],
			["ann-laptop", "ann", ends(24)],
			["ann-old", "ann", ends(-1)],
			["bob-phone", "bob", ends(24)],
			["guest-tab", "guest", ends(24)],
		].map(([id, userId, expiresAt]) => ({
			id: id as string,
			userId: userId as string,
			token: `token-${id}`,
			expiresAt: expiresAt as Date,
			updatedAt: now,
		})),
	);
});

describe("push subscriptions", () => {
	it("stores a device for the caller's sign-in, which only that sign-in's settings list", async () => {
		const phone = device(ENDPOINT("ann-1"));
		expect(await addPushSubscription(as("ann", "ann-phone"), "taskline", phone)).toEqual({
			key: vapid.publicKey,
			endpoints: [phone.endpoint],
		});
		expect(await getPushSettings(as("ann", "ann-laptop"), "taskline")).toEqual({ key: vapid.publicKey, endpoints: [] });
		// Another product's worker is another subscription.
		expect((await getPushSettings(as("ann", "ann-phone"), "kharcha")).endpoints).toEqual([]);
	});

	it("hands a browser's row to whoever turns push on there last", async () => {
		const shared = device(ENDPOINT("shared"));
		await addPushSubscription(as("ann", "ann-phone"), "taskline", shared);
		await addPushSubscription(as("bob", "bob-phone"), "taskline", shared);
		expect((await getPushSettings(as("ann", "ann-phone"), "taskline")).endpoints).toEqual([]);
		expect((await getPushSettings(as("bob", "bob-phone"), "taskline")).endpoints).toEqual([shared.endpoint]);
	});

	it("removes only the caller's own subscription", async () => {
		const phone = device(ENDPOINT("ann-1"));
		await addPushSubscription(as("ann", "ann-phone"), "taskline", phone);
		await removePushSubscription(as("bob", "bob-phone"), "taskline", { endpoint: phone.endpoint });
		expect((await getPushSettings(as("ann", "ann-phone"), "taskline")).endpoints).toEqual([phone.endpoint]);
		await removePushSubscription(as("ann", "ann-phone"), "taskline", { endpoint: phone.endpoint });
		expect((await getPushSettings(as("ann", "ann-phone"), "taskline")).endpoints).toEqual([]);
	});

	it("refuses a guest and an impersonating admin, and is not there without keys", async () => {
		const phone = device(ENDPOINT("x"));
		expect(await code(addPushSubscription(as("guest", "guest-tab"), "taskline", phone))).toBe("FORBIDDEN");
		const impersonated = as("ann", "ann-phone", { sessionRow: { id: "ann-phone", impersonatedBy: "admin-1" } });
		expect(await code(addPushSubscription(impersonated, "taskline", phone))).toBe("FORBIDDEN");
		expect(await code(addPushSubscription(as("ann", "ann-phone", { vapid: null }), "taskline", phone))).toBe(
			"NOT_FOUND",
		);
		const off = { key: null, endpoints: [] };
		expect(await getPushSettings(as("guest", "guest-tab"), "taskline")).toEqual(off);
		expect(await getPushSettings(impersonated, "taskline")).toEqual(off);
		expect(await getPushSettings(as("ann", "ann-phone", { vapid: null }), "taskline")).toEqual(off);
	});

	it("ends with the sign-in: signing out deletes the device's subscription", async () => {
		await addPushSubscription(as("ann", "ann-phone"), "taskline", device(ENDPOINT("ann-1")));
		await db.delete(session).where(eq(session.id, "ann-phone"));
		expect(await db.select().from(pushSubscription)).toEqual([]);
	});
});

describe("sendPush", () => {
	const message: PushMessage = {
		title: "WEB-4 · Login",
		body: "Bikash assigned you",
		url: "/app/taskline",
		tag: "t:4",
	};

	/** A push service that answers 201, or what `answers` says for an endpoint, and records each request. */
	const pushService = (answers: Record<string, number | "down"> = {}) => {
		const calls: Array<{ url: string; headers: Headers; body: Uint8Array }> = [];
		const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
			const url = String(input);
			calls.push({ url, headers: new Headers(init?.headers), body: init?.body as Uint8Array });
			const answer = answers[url] ?? 201;
			if (answer === "down") throw new TypeError("fetch failed");
			return new Response(null, { status: answer });
		}) as typeof fetch;
		return { calls, fetcher };
	};

	it("pushes to each live device, encrypted and signed, and forgets the ones the service says are gone", async () => {
		await addPushSubscription(as("ann", "ann-phone"), "taskline", device(ENDPOINT("phone")));
		await addPushSubscription(as("ann", "ann-laptop"), "taskline", device(ENDPOINT("laptop")));
		await addPushSubscription(as("ann", "ann-old"), "taskline", device(ENDPOINT("expired")));
		await addPushSubscription(as("ann", "ann-phone"), "kharcha", device(ENDPOINT("kharcha")));
		const { calls, fetcher } = pushService({ [ENDPOINT("laptop")]: 410 });

		expect(await sendPush(db, "taskline", "ann", message, { vapid, fetcher, now })).toBe(1);
		expect(calls.map((call) => call.url).sort()).toEqual([ENDPOINT("laptop"), ENDPOINT("phone")]);
		const [call] = calls;
		expect(call?.headers.get("authorization")).toMatch(/^vapid t=.+, k=/);
		expect(call?.headers.get("content-encoding")).toBe("aes128gcm");
		expect(call?.headers.get("ttl")).toBe("86400");
		expect(call?.headers.get("topic")).toMatch(/^[A-Za-z0-9_-]{32}$/);
		// Encrypted: the title isn't in the body.
		expect(Buffer.from(call?.body ?? []).toString("latin1")).not.toContain("WEB-4");
		expect(
			(await db.select({ endpoint: pushSubscription.endpoint }).from(pushSubscription))
				.map((row) => row.endpoint)
				.sort(),
		).toEqual([ENDPOINT("expired"), ENDPOINT("kharcha"), ENDPOINT("phone")]);
	});

	it("never throws: a push service that is down counts as not sent", async () => {
		await addPushSubscription(as("ann", "ann-phone"), "taskline", device(ENDPOINT("phone")));
		const { fetcher } = pushService({ [ENDPOINT("phone")]: "down" });
		expect(await sendPush(db, "taskline", "ann", message, { vapid, fetcher, now })).toBe(0);
		expect(await db.select().from(pushSubscription)).toHaveLength(1);
	});

	it("never posts to a host that isn't a push service, and sends nothing without keys", async () => {
		await db.insert(pushSubscription).values({
			userId: "ann",
			sessionId: "ann-phone",
			app: "taskline",
			endpoint: "https://169.254.169.254/latest",
			...device("").keys,
		});
		const { calls, fetcher } = pushService();
		expect(await sendPush(db, "taskline", "ann", message, { vapid, fetcher, now })).toBe(0);
		expect(calls).toEqual([]);
		expect(await db.select().from(pushSubscription)).toEqual([]);

		await addPushSubscription(as("ann", "ann-phone"), "taskline", device(ENDPOINT("phone")));
		expect(await sendPush(db, "taskline", "ann", message, { vapid: null, fetcher, now })).toBe(0);
		expect(calls).toEqual([]);
	});
});
