import { onlineManager } from "@tanstack/react-query";
import { StartClient } from "@tanstack/react-start/client";
import { StrictMode, startTransition } from "react";
import { hydrateRoot } from "react-dom/client";
import { isAppError } from "./lib/errors";
import { loadSentry } from "./lib/observability/sentry-client";

// Browser Sentry downloads in parallel with hydration instead of being part of the
// entry chunk; errors before it's ready are buffered (src/lib/observability/sentry-client.ts).
// (Zod is configured by src/lib/zod.ts.)
void loadSentry();

/**
 * React logs every error an error boundary catches. An AppError is the server's
 * answer, shown as its status page: a refusal is the page's intended outcome, and
 * a 5xx was already logged and reported on the server. Everything else is a bug
 * in the browser and is logged, as React would (and ErrorPage reports it to
 * Sentry), unless the browser is offline (the offline page says so).
 */
const onCaughtError = (error: unknown, info: { componentStack?: string | undefined }) => {
	// An AppError is the server's answer: a refusal is the page's outcome, and a 5xx was logged and
	// reported by the server with its request id, which the status page shows (decision 0308).
	if (isAppError(error)) return;
	// Offline, a failed request is the offline page, not a bug.
	if (!onlineManager.isOnline()) return;
	console.error(error, info.componentStack ?? "");
};

/** Custom client entry (TanStack Start's default plus the Sentry loader and error filter above). */
startTransition(() => {
	hydrateRoot(
		document,
		<StrictMode>
			<StartClient />
		</StrictMode>,
		{ onCaughtError },
	);
});
