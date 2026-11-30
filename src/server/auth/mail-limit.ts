import "@tanstack/react-start/server-only";
import { createHmac } from "node:crypto";
import { APIError } from "better-auth/api";
import type { Db } from "../db/types";
import { serverEnv } from "../env";
import { consumeRateLimit, type RateLimitRule } from "../http/rate-limit";
import { CLIENT_IP_HEADER, clientNetwork } from "./client-ip";
import type { BeforeHookContext } from "./hooks";

/**
 * How many auth emails one client (its network, `clientNetwork`) can have sent to one address in
 * an hour (decisions 0355, 0357): enough to fill no inbox and to guess at no code. Counted per
 * client, so a stranger who spends theirs doesn't stop the address's owner asking for a reset.
 */
export const MAIL_LIMIT: RateLimitRule = { max: 10, windowSeconds: 60 * 60 };

/**
 * How many one address can be sent in an hour by every client together: what many clients
 * could send it. Shutting its owner out takes ten networks asking all hour.
 */
export const MAIL_LIMIT_TOTAL: RateLimitRule = { max: 100, windowSeconds: 60 * 60 };

/** The endpoints that email an address typed into them, and the field that holds it. */
const MAIL_PATHS: Readonly<Record<string, "email" | "newEmail">> = {
	"/sign-up/email": "email",
	"/request-password-reset": "email",
	"/send-verification-email": "email",
	"/email-otp/send-verification-otp": "email",
	"/change-email": "newEmail",
};

/** The address a request would email, or null: lowercased, as Better Auth stores it. */
function addressOf(path: string, body: unknown): string | null {
	const field = MAIL_PATHS[path];
	if (!field || typeof body !== "object" || body === null) return null;
	const value: unknown = (body as Record<string, unknown>)[field];
	return typeof value === "string" ? value.trim().toLowerCase() : null;
}

/** A keyed hash, so the table holds no address and no client's. */
const hashOf = (text: string) =>
	createHmac("sha256", serverEnv.BETTER_AUTH_SECRET).update(text).digest("hex").slice(0, 32);

/** The client's network, as Better Auth reads its address (the header we set, `withTrustedClientIp`). */
function networkOf(ctx: BeforeHookContext): string {
	const ip = ctx.headers?.get(CLIENT_IP_HEADER) ?? ctx.request?.headers.get(CLIENT_IP_HEADER);
	return ip ? clientNetwork(ip) : "unknown";
}

/**
 * Refuses another email to an address past either limit: this client's for the address, then
 * every client's. The answer is the same for an address with an account and one without, so
 * it tells nobody which is which.
 */
export async function limitMailPerAddress(ctx: BeforeHookContext, db: Db): Promise<void> {
	const address = addressOf(ctx.path, ctx.body);
	if (!address) return;
	const own = await consumeRateLimit(db, `auth-mail:${hashOf(`${address} ${networkOf(ctx)}`)}`, MAIL_LIMIT);
	if (own.allowed && (await consumeRateLimit(db, `auth-mail-all:${hashOf(address)}`, MAIL_LIMIT_TOTAL)).allowed) return;
	throw new APIError("TOO_MANY_REQUESTS", {
		code: "TOO_MANY_EMAILS",
		message: "Too many emails to this address: try again later",
	});
}
