import "@tanstack/react-start/server-only";
import type { AnyTextAdapter } from "@tanstack/ai";
import { createGeminiChat } from "@tanstack/ai-gemini";
import { serverEnv } from "@/server/env";
import { createOutbound } from "@/server/http/outbound";

/**
 * The AI features' one model (decision 0378): Gemini through TanStack AI. Its requests go
 * through `createOutbound` (Gemini's host only, one deadline, a log line with the path and
 * never the prompt). A service takes it in its services as `ai`; tests pass `fakeText()`
 * from `@tanstack/ai/testing`, and left out it is this app's.
 */
export type AiModel = AnyTextAdapter;

/** Gemini's newest Flash on AI Studio's free tier (checked 2026-12-04). */
export const AI_MODEL = "gemini-3.8-flash";

/** How long one call may take, its streamed answer included. */
const TIMEOUT_MS = 60_000;

/** Whether the AI features are on: a key is set and the day's limit isn't 0. Without it the UI hides every AI control. */
export const aiConfigured = (): boolean => Boolean(serverEnv.GEMINI_API_KEY) && serverEnv.AI_DAILY_LIMIT > 0;

let model: AiModel | null | undefined;

/** This app's model, or null when no key is set. Made once. */
export function aiModel(): AiModel | null {
	if (model === undefined) {
		const key = serverEnv.GEMINI_API_KEY;
		const base = serverEnv.GEMINI_API_BASE;
		model = key
			? createGeminiChat(AI_MODEL, key, {
					baseURL: base,
					httpOptions: {
						timeout: TIMEOUT_MS,
						fetch: createOutbound({ service: "gemini", bases: [base], timeoutMs: TIMEOUT_MS }),
					},
				})
			: null;
	}
	return model;
}
