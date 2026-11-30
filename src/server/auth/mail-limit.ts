import "@tanstack/react-start/server-only";
import { createHmac } from "node:crypto";
import { APIError } from "better-auth/api";
import type { Db } from "../db/types";
import { serverEnv } from "../env";
import { consumeRateLimit, type RateLimitRule } from "../http/rate-limit";
import type { BeforeHookContext } from "./hooks";

/**
 * How many auth emails one address can be sent in an hour, whoever asks (decision 0355).
 * Better Auth's own limits count per client address, so many of them could fill one inbox,
 * or ask for code after code to guess at.
 */
export const MAIL_LIMIT: RateLimitRule = { max: 10, windowSeconds: 60 * 60 };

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

/** The limit's key: a keyed hash, so the table holds no address. */
const keyOf = (address: string) =>
	`auth-mail:${createHmac("sha256", serverEnv.BETTER_AUTH_SECRET).update(address).digest("hex").slice(0, 32)}`;

/**
 * Refuses another email to an address past its limit. The answer is the same for an
 * address with an account and one without, so it tells nobody which is which.
 */
export async function limitMailPerAddress(ctx: BeforeHookContext, db: Db): Promise<void> {
	const address = addressOf(ctx.path, ctx.body);
	if (!address) return;
	const { allowed } = await consumeRateLimit(db, keyOf(address), MAIL_LIMIT);
	if (allowed) return;
	throw new APIError("TOO_MANY_REQUESTS", {
		code: "TOO_MANY_EMAILS",
		message: "Too many emails to this address: try again later",
	});
}
