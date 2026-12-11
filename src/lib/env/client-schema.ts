import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";
import { throwEnvError } from "./shared.ts";

/**
 * Client (public) environment schema. Every key must start with VITE_,
 * because Vite inlines these values into the browser bundle at build time.
 *
 * Kept separate from client-env.ts so vite.config.ts can validate the same
 * schema at startup, where `import.meta.env` does not exist yet.
 */
export const clientEnvSchema = {
	VITE_APP_TITLE: z
		.string({ error: (issue) => (issue.input === undefined ? "Required. Used in the header and <title>." : undefined) })
		.trim()
		.min(1, "Required. Used in the header and <title>.")
		.max(60),
	VITE_SITE_URL: z
		.url({
			error: (issue) =>
				issue.input === undefined
					? "Required. The public origin, e.g. https://example.com."
					: "Must be an absolute URL, e.g. https://example.com.",
		})
		// Zod runs refinements even after .url() fails, so parse defensively.
		.refine(
			(value) => !URL.canParse(value) || (new URL(value).pathname === "/" && !value.endsWith("/")),
			"Origin only: no path and no trailing slash, e.g. https://example.com.",
		)
		.refine(
			(value) => !URL.canParse(value) || /^https?:$/.test(new URL(value).protocol),
			"Must start with http:// or https://.",
		),

	// The site's X (Twitter) account, e.g. @name: every page's card names it as twitter:site and
	// twitter:creator. Unset, neither tag is sent.
	VITE_X_HANDLE: z
		.string()
		.trim()
		.regex(/^@\w{1,15}$/, "Must be an X handle: @ and up to 15 letters, digits or underscores.")
		.optional(),

	// Observability (all optional). Unset = that service is off and makes no network calls.
	// Sentry DSNs and PostHog project keys are public by design (they only allow sending data).
	VITE_SENTRY_DSN: z.url("Must be the DSN URL from Sentry project settings.").optional(),
	// Development only: trace every request and navigation (off by default, it slows `pnpm dev`).
	VITE_SENTRY_DEV_TRACING: z.enum(["true", "false"], "Must be true or false.").optional(),
	VITE_POSTHOG_KEY: z.string().trim().startsWith("phc_", "PostHog project API keys start with 'phc_'.").optional(),
	VITE_POSTHOG_HOST: z.url("Must be your PostHog ingest host, e.g. https://eu.i.posthog.com.").optional(),

	// Monetag ads on the portfolio's public pages (decision 0301), from the dashboard's "Get tag" for
	// the MultiTag: <script src="VITE_MONETAG_TAG_URL" data-zone="VITE_MONETAG_ZONE">. Both or neither;
	// unset, there are no ads. They load only after the visitor accepts the consent banner.
	VITE_MONETAG_TAG_URL: z
		.url({ protocol: /^https$/, error: "Must be the tag's https:// script URL from Monetag's dashboard." })
		.optional(),
	VITE_MONETAG_ZONE: z.string().trim().regex(/^\d+$/, "Must be the tag's data-zone number.").optional(),

	// For the e2e harness only: keep the /dev pages in a build (src/lib/dev-routes.ts). Never in production:
	// the build and the server refuse it on a production deploy (devRoutesInProduction): VERCEL_ENV
	// "production", or DEPLOY_TARGET "docker", which the Dockerfile sets in both its stages (decision 0344).
	VITE_DEV_ROUTES: z.enum(["true", "false"], "Must be true or false.").optional(),
};

/** True in a production deploy: Vercel's production environment, or the Docker image (decision 0344). */
export const isProductionDeploy = (env: Record<string, string | boolean | number | undefined>) =>
	env.VERCEL_ENV === "production" || env.DEPLOY_TARGET === "docker";

/** True when a production deploy would ship the /dev pages; vite.config.ts and the server boot refuse it. */
export const devRoutesInProduction = (env: Record<string, string | boolean | number | undefined>) =>
	env.VITE_DEV_ROUTES === "true" && isProductionDeploy(env);

/** The error a production build gives when VITE_DEV_ROUTES is on. */
export const DEV_ROUTES_IN_PRODUCTION =
	"VITE_DEV_ROUTES=true is for the e2e harness only: it would publish the /dev pages in production. Unset it.";

/** The client's environment, validated: every VITE_ variable the app reads. */
export const createClientEnv = (runtimeEnv: Record<string, string | boolean | number | undefined>) =>
	createEnv({
		clientPrefix: "VITE_",
		client: clientEnvSchema,
		runtimeEnv,
		emptyStringAsUndefined: true,
		onValidationError: throwEnvError("client"),
	});
