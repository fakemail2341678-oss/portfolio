import type { ErrorEvent, EventHint } from "@sentry/tanstackstart-react";
import { clientEnv } from "@/lib/env/client";
import { isAppError } from "@/lib/errors";
import { scrubBreadcrumb, scrubSentryEvent, scrubStreamedSpan } from "./scrub";

/**
 * Shared Sentry options for the browser (sentry-client.ts) and the
 * server (src/sentry.server.ts). With no VITE_SENTRY_DSN Sentry is never
 * initialised, so nothing is captured or sent.
 */
export const sentryDsn = clientEnv.VITE_SENTRY_DSN;

/**
 * AppErrors are expected outcomes (4xx) or already reported: unexpected server
 * errors are captured with their original stack in normalizeServerError before
 * they become a generic INTERNAL AppError. Dropping them avoids noise and duplicates.
 */
export const dropExpectedErrors = (event: ErrorEvent, hint: EventHint): ErrorEvent | null => {
	if (isAppError(hint.originalException)) return null;
	// A page's query can hold a token (a reset link's): only the path is sent (decision 0354).
	const scrubbed = scrubSentryEvent(event);
	// The server SDK still attaches the client IP from the request; we only ever send the user id.
	if (scrubbed.user?.ip_address) {
		const { ip_address: _ip, ...user } = scrubbed.user;
		return { ...scrubbed, user };
	}
	return scrubbed;
};

/** Tags a server event with the request it happened in (kept if the event already has one). */
export const tagRequestId = (event: ErrorEvent, requestId: string | undefined): ErrorEvent =>
	requestId && !event.tags?.requestId ? { ...event, tags: { ...event.tags, requestId } } : event;

/** Sentry's options for a DSN: the environment, trace sampling, no personal data, and the filter for expected errors. */
export const sentryOptions = (dsn: string) => ({
	dsn,
	environment: import.meta.env.MODE,
	// 10% of traces in production (adjust to your traffic and quota). None in development unless
	// VITE_SENTRY_DEV_TRACING=true: tracing every dev request and navigation slows `pnpm dev` down.
	tracesSampleRate: import.meta.env.PROD ? 0.1 : clientEnv.VITE_SENTRY_DEV_TRACING === "true" ? 1 : 0,
	// No IP addresses, cookies, request bodies, queries, database parameters (decision 0355), local
	// variables or AI prompts. Sentry 11 has no `sendDefaultPii`: `dataCollection` says what it
	// collects, and collects all of it when left out (decision 0389). The user id is set explicitly (ObservabilitySync).
	dataCollection: {
		userInfo: false,
		cookies: false,
		httpBodies: [],
		urlQueryParams: false,
		databaseQueryData: false,
		stackFrameVariables: false,
		genAI: { inputs: false, outputs: false },
	},
	beforeSend: dropExpectedErrors,
	// Spans and breadcrumbs carry URLs too: paths only (decision 0354). Sentry 11 streams spans and
	// never calls `beforeSendTransaction`: `beforeSendSpan` is called in both lifecycles (decision 0389).
	beforeSendSpan: scrubStreamedSpan,
	beforeBreadcrumb: scrubBreadcrumb,
});
