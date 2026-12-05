import "@tanstack/react-start/server-only";
import { AppError, ruleError } from "@/lib/errors";
import { m } from "@/paraglide/messages";
import type { Db } from "@/server/db/types";
import { serverEnv } from "@/server/env";
import { consumeRateLimit, enforceRateLimit, type RateLimitRule } from "@/server/http/rate-limit";
import { errorFields, log } from "@/server/log";
import { type AiModel, aiModel } from "./client";

/** One AI feature's limit for one caller: the feature's name, who is asking (a user id or an address's hash), and the window. */
export type AiUse = { feature: string; caller: string; rule: RateLimitRule };

/** The whole app's calls in a day (AI_DAILY_LIMIT), under the free tier's requests per day. */
const DAY_SECONDS = 24 * 60 * 60;

/**
 * The model for one call, after its limits (decision 0378). Refused when AI isn't
 * configured (NOT_FOUND), when the caller has used the feature's window up (`use`; null when
 * the caller is limited elsewhere, as a route's own limit), or when the
 * app has used its day up (RATE_LIMITED). The call counts before it is made, so a failed
 * one counts too. `ai` is the services' model: undefined is this app's, null is none.
 */
export async function startAiCall(db: Db, ai: AiModel | null | undefined, use: AiUse | null): Promise<AiModel> {
	const model = ai === undefined ? aiModel() : ai;
	if (!model || serverEnv.AI_DAILY_LIMIT === 0) {
		throw ruleError("NOT_FOUND", "AI is not configured", m.error_ai_unavailable());
	}
	if (use) await enforceRateLimit(db, `ai:${use.feature}:${use.caller}`, use.rule);
	const day = await consumeRateLimit(db, "ai:day", { max: serverEnv.AI_DAILY_LIMIT, windowSeconds: DAY_SECONDS });
	if (!day.allowed) throw ruleError("RATE_LIMITED", "AI daily limit", m.error_ai_daily_limit());
	return model;
}

/**
 * Runs a model call. What fails inside it (Gemini down or out of quota, an answer that
 * doesn't fit the schema) is logged and becomes UPSTREAM_UNAVAILABLE with a message the
 * person can read; an AppError passes as it is.
 *
 * Kharcha's receipt reader and Taskline's helpers call it; the portfolio streams instead.
 * `@public` keeps knip quiet in a project stripped down to the portfolio (CI's template row).
 *
 * @public
 */
export async function runAi<T>(feature: string, work: () => Promise<T>): Promise<T> {
	try {
		return await work();
	} catch (error) {
		if (error instanceof AppError) throw error;
		log("warn", "ai call failed", { feature, ...errorFields(error) });
		throw ruleError("UPSTREAM_UNAVAILABLE", `AI call failed: ${feature}`, m.error_ai_failed());
	}
}
