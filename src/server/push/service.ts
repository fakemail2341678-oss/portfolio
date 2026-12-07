import "@tanstack/react-start/server-only";
import { createHash } from "node:crypto";
import { generateRequestDetails } from "web-push";
import { AppError, ruleError } from "@/lib/errors";
import {
	isPushEndpoint,
	type PushEndpointInput,
	type PushMessage,
	type PushSettings,
	type PushSubscriptionInput,
} from "@/lib/push/schema";
import type { SessionCaller } from "@/lib/session";
import { m } from "@/paraglide/messages";
import type { SessionRow } from "@/server/auth/session";
import type { Db } from "@/server/db/types";
import { serverEnv } from "@/server/env";
import { createOutbound } from "@/server/http/outbound";
import { errorFields, log } from "@/server/log";
import * as repo from "./repository";

/**
 * Web push (decision 0380): a product's notifications on the devices where a person turned
 * them on, beside the emails (src/server/notify/deliver.ts calls `sendPush`). Each product has
 * its own service worker (`/app/<product>/sw.js`, src/server/push/worker.ts), so its own
 * subscription per browser; `app` names the product in every call.
 *
 * Off without VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY: the settings say so (`key: null`), a
 * subscription is refused and nothing is sent. A guest never gets push (their notifications
 * are never delivered), and an admin impersonating someone can't subscribe their own device.
 */

/** The key pair that signs pushes, and who the push services may contact about them. */
export type VapidKeys = { publicKey: string; privateKey: string; subject: string };

/** What the push functions need: the database, the caller, and (for tests) their sign-in and keys. */
export type PushServices = {
	db: Db;
	user: SessionCaller;
	/** The caller's session row; read from the request when absent. */
	sessionRow?: SessionRow | null;
	/** The VAPID keys; read from the environment when absent. */
	vapid?: VapidKeys | null;
};

/** How long a push service keeps a push for a device that is offline: a day, then the digest has it. */
const TTL_SECONDS = 24 * 60 * 60;
const TITLE_MAX = 120;
const BODY_MAX = 400;

/** An https URL or the sender's address: a localhost subject would be refused by Apple. */
const subjectOf = (): string => {
	if (serverEnv.VAPID_SUBJECT) return serverEnv.VAPID_SUBJECT;
	if (serverEnv.BETTER_AUTH_URL.startsWith("https://")) return serverEnv.BETTER_AUTH_URL;
	const address = /<([^<>]+)>$/.exec(serverEnv.EMAIL_FROM)?.[1] ?? serverEnv.EMAIL_FROM;
	return `mailto:${address}`;
};

/** The configured keys, or null when push isn't set up. */
export const vapidKeys = (): VapidKeys | null =>
	serverEnv.VAPID_PUBLIC_KEY && serverEnv.VAPID_PRIVATE_KEY
		? { publicKey: serverEnv.VAPID_PUBLIC_KEY, privateKey: serverEnv.VAPID_PRIVATE_KEY, subject: subjectOf() }
		: null;

const keysOf = (services: Pick<PushServices, "vapid">) => (services.vapid === undefined ? vapidKeys() : services.vapid);

const sessionOf = async (services: Pick<PushServices, "sessionRow">): Promise<SessionRow | null> => {
	if (services.sessionRow !== undefined) return services.sessionRow;
	const { getServerSessionRow } = await import("@/server/auth/session");
	return getServerSessionRow();
};

const OFF: PushSettings = { key: null, endpoints: [] };

/** Whether push can be offered to the caller, and which devices this sign-in turned on for `app`. */
export async function getPushSettings(services: PushServices, app: string): Promise<PushSettings> {
	const keys = keysOf(services);
	if (!keys || services.user.isGuest) return OFF;
	const row = await sessionOf(services);
	if (!row || row.impersonatedBy) return OFF;
	return { key: keys.publicKey, endpoints: await repo.sessionEndpoints(services.db, row.id, app) };
}

/** Turns push on for this device: its subscription, tied to the caller's sign-in. */
export async function addPushSubscription(
	services: PushServices,
	app: string,
	input: PushSubscriptionInput,
): Promise<PushSettings> {
	if (!keysOf(services)) throw new AppError("NOT_FOUND", "Push is not configured");
	if (services.user.isGuest) throw ruleError("FORBIDDEN", "Push for a guest", m.push_error_guest());
	const row = await sessionOf(services);
	if (!row) throw new AppError("UNAUTHORIZED", "Authentication required");
	if (row.impersonatedBy) {
		throw ruleError("FORBIDDEN", "Push while impersonating", m.auth_error_impersonating());
	}
	await repo.upsertSubscription(services.db, {
		userId: services.user.id,
		sessionId: row.id,
		app,
		endpoint: input.endpoint,
		p256dh: input.keys.p256dh,
		auth: input.keys.auth,
	});
	return getPushSettings(services, app);
}

/** Turns push off for this device (the caller's own subscription only). */
export async function removePushSubscription(
	services: PushServices,
	app: string,
	input: PushEndpointInput,
): Promise<PushSettings> {
	await repo.deleteSubscription(services.db, services.user.id, app, input.endpoint);
	return getPushSettings(services, app);
}

/** What `sendPush` takes besides the message: the keys and a fetch, for tests; the clock. */
export type PushOptions = { vapid?: VapidKeys | null; fetcher?: typeof fetch; now?: Date };

/** A sender as the notification engine takes it: how many devices got the push. */
export type PushSender = (db: Db, app: string, userId: string, message: PushMessage) => Promise<number>;

const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

/** The push service's Topic: pushes with the same one replace each other while the device is offline. */
const topicOf = (tag: string) => createHash("sha256").update(tag).digest("base64url").slice(0, 32);

type Outcome = "sent" | "gone" | "failed";

async function pushOne(
	subscription: { endpoint: string; p256dh: string; auth: string },
	payload: string,
	topic: string,
	keys: VapidKeys,
	fetcher: typeof fetch | undefined,
): Promise<Outcome> {
	const { endpoint } = subscription;
	// Stored before the list of push services changed: it can never be sent to.
	if (!isPushEndpoint(endpoint)) return "gone";
	const host = new URL(endpoint).hostname;
	let request: ReturnType<typeof generateRequestDetails>;
	try {
		request = generateRequestDetails(
			{ endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
			payload,
			{ vapidDetails: keys, TTL: TTL_SECONDS, urgency: "normal", topic },
		);
	} catch (error) {
		// Keys a browser would never make: the subscription can't be encrypted to, ever.
		log("warn", "push subscription unusable", { host, ...errorFields(error) });
		return "gone";
	}
	const call = createOutbound({
		service: "web-push",
		bases: [new URL(endpoint).origin],
		timeoutMs: 10_000,
		logs: "failures",
		...(fetcher ? { fetcher } : {}),
	});
	const headers = Object.fromEntries(
		Object.entries(request.headers)
			.filter(([name]) => name.toLowerCase() !== "content-length")
			.map(([name, value]) => [name, String(value)]),
	);
	try {
		const response = await call(request.endpoint, {
			method: "POST",
			headers,
			body: request.body ? new Uint8Array(request.body) : null,
			outbound: { label: "push" },
		});
		await response.body?.cancel().catch(() => undefined);
		if (response.ok) return "sent";
		if (response.status === 404 || response.status === 410) return "gone";
		log("warn", "push refused", { host, status: response.status });
		return "failed";
	} catch (error) {
		log("warn", "push failed", { host, ...errorFields(error) });
		return "failed";
	}
}

/**
 * Pushes `message` to every device where `userId` turned `app`'s push on and is still signed
 * in. A subscription the push service says is gone (404, 410) is deleted. Never throws: a
 * push that fails is logged, and the email and the inbox still have it.
 */
export async function sendPush(
	db: Db,
	app: string,
	userId: string,
	message: PushMessage,
	options: PushOptions = {},
): Promise<number> {
	const keys = options.vapid === undefined ? vapidKeys() : options.vapid;
	if (!keys) return 0;
	try {
		const subscriptions = await repo.liveSubscriptions(db, app, userId, options.now ?? new Date());
		if (subscriptions.length === 0) return 0;
		const payload = JSON.stringify({
			...message,
			title: cut(message.title, TITLE_MAX),
			body: cut(message.body, BODY_MAX),
		});
		const outcomes = await Promise.all(
			subscriptions.map((each) => pushOne(each, payload, topicOf(message.tag), keys, options.fetcher)),
		);
		await repo.deleteEndpoints(
			db,
			subscriptions.filter((_each, index) => outcomes[index] === "gone").map((each) => each.endpoint),
		);
		return outcomes.filter((outcome) => outcome === "sent").length;
	} catch (error) {
		log("error", "push delivery failed", { app, userId, ...errorFields(error) });
		return 0;
	}
}
