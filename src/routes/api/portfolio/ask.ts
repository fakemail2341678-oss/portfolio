import { chatParamsFromRequestBody, toServerSentEventsResponse } from "@tanstack/ai";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { locales } from "@/paraglide/runtime";
import { db } from "@/server/db/client";
import { defineApiRoute } from "@/server/http/api-route";
import { askAboutWork } from "@/server/portfolio/ask/service";

/** What the page forwards beside the conversation: its language. */
const forwardedSchema = z.object({ locale: z.enum(locales) });

/**
 * /api/portfolio/ask: "Ask about my work" (decision 0378). The page's chat (TanStack AI's
 * `useChat`) posts the conversation; the answer streams back as server-sent events. From
 * our own pages only, 10 questions per visitor in 10 minutes (by session, else by the
 * address's hash), and the app's day through `startAiCall`.
 */
export const Route = createFileRoute("/api/portfolio/ask")({
	server: {
		handlers: defineApiRoute({
			name: "portfolio-ask",
			methods: ["POST"],
			auth: "optional",
			sameOrigin: true,
			rateLimit: { max: 10, windowSeconds: 600 },
			// The answer streams for as long as the model writes (Gemini's own deadline is a minute).
			timeoutMs: false,
			handler: async ({ request, json }) => {
				const body = await json();
				const params = await chatParamsFromRequestBody(body).catch(() => {
					throw new AppError("VALIDATION", "Not a chat request");
				});
				const forwarded = forwardedSchema.safeParse(params.forwardedProps);
				if (!forwarded.success) throw new AppError("VALIDATION", "The page's language is missing");
				const abortController = new AbortController();
				request.signal.addEventListener("abort", () => abortController.abort(), { once: true });
				const stream = await askAboutWork(
					{ db },
					{ locale: forwarded.data.locale, threadId: params.threadId, messages: params.messages, abortController },
				);
				return toServerSentEventsResponse(stream, { abortController });
			},
		}).handlers,
	},
});
