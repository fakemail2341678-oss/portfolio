import "@tanstack/react-start/server-only";
import { createHmac } from "node:crypto";
import { createOutbound, type Outbound } from "@/server/http/outbound";

/**
 * The realtime service, Ably (decisions 0243 and 0383), without its server SDK: the server signs
 * browsers' tokens itself and publishes over the REST API. Marquee's watch parties and Taskline's
 * live boards use it, each with its own key; the key never leaves the server.
 */

/** Where ably-js 2 connects from the browser: its main endpoint and its fallback hosts (a page's `connect-src`). */
export const ABLY_ORIGINS: readonly string[] = [
	"https://main.realtime.ably.net",
	"wss://main.realtime.ably.net",
	"https://*.ably-realtime.com",
	"wss://*.ably-realtime.com",
];

/** The REST API's host (https://ably.com/docs/api/rest-api). */
const REST_BASE = "https://main.realtime.ably.net";

const encoded = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");

export type AblyTokenClaims = {
	/** What the token may do on which channels: `{ "channel": ["subscribe"] }`. */
	capability: Record<string, ReadonlyArray<string>>;
	/** The client's id, which the service vouches for to the others; none for a client that only listens. */
	clientId?: string;
	ttlS: number;
};

/**
 * An Ably JWT, signed here with the key's secret (`appId.keyId:secret`): it carries the key's name,
 * never its secret, and can do only what `capability` says until it runs out.
 */
export function mintAblyToken(key: string, claims: AblyTokenClaims, now = Date.now()): string {
	const [keyName = "", secret = ""] = key.split(":");
	const issued = Math.floor(now / 1000);
	const head = encoded({ typ: "JWT", alg: "HS256", kid: keyName });
	const body = encoded({
		iat: issued,
		exp: issued + claims.ttlS,
		"x-ably-capability": JSON.stringify(claims.capability),
		...(claims.clientId ? { "x-ably-clientId": claims.clientId } : {}),
	});
	const signature = createHmac("sha256", secret).update(`${head}.${body}`).digest("base64url");
	return `${head}.${body}.${signature}`;
}

const restOptions = { service: "ably", bases: [REST_BASE], timeoutMs: 5_000, logs: "failures" } as const;
let rest: Outbound | undefined;

/**
 * Publishes one message on a channel, with the key (Basic auth, over TLS). A write: sent once.
 * True when the service took it (201); false when it answered otherwise, which the caller logs.
 * `fetcher` is for tests.
 */
export async function publishAbly(
	key: string,
	channel: string,
	message: { name: string; data?: unknown },
	fetcher?: typeof fetch,
): Promise<boolean> {
	rest ??= createOutbound(restOptions);
	const call = fetcher ? createOutbound({ ...restOptions, fetcher }) : rest;
	const response = await call(`${REST_BASE}/channels/${encodeURIComponent(channel)}/messages`, {
		method: "POST",
		headers: {
			authorization: `Basic ${Buffer.from(key).toString("base64")}`,
			"content-type": "application/json",
		},
		body: JSON.stringify(message),
		outbound: { label: "publish" },
	});
	return response.ok;
}
