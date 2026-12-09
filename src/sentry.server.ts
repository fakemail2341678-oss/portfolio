/**
 * Server Sentry setup, imported first by src/server.ts. This is Sentry's
 * "without --import" option, the one that works on serverless hosts (Vercel);
 * it instruments Node's native fetch/http. No DSN, no Sentry.
 *
 * Not named `instrument.server.ts` (decision 0370): under that name Sentry's Vite
 * plugin (11.13+) also bundles it into Nitro's own build and runs it when the server
 * starts. That copy initialises first and wins, and its beforeSend reads its own
 * copy of request-scope's AsyncLocalStorage, which no request enters, so events
 * lost their request id.
 */
import * as Sentry from "@sentry/tanstackstart-react";
import { dropExpectedErrors, sentryDsn, sentryOptions, tagRequestId } from "./lib/observability/sentry";
import { currentRequestId } from "./server/http/request-scope";
import { onShutdown } from "./server/http/shutdown";

if (sentryDsn) {
	Sentry.init({
		...sentryOptions(sentryDsn),
		// Every server event carries the request id: the same one as the x-request-id header and the log lines.
		beforeSend: (event, hint) => {
			const kept = dropExpectedErrors(event, hint);
			return kept && tagRequestId(kept, currentRequestId());
		},
	});
	// On `docker stop`, the events still queued go out before the process ends (decision 0427).
	onShutdown("sentry", () => Sentry.flush(2000));
}
