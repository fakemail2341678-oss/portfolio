/**
 * Server-only environment. Never import this from client code.
 *
 * Three layers keep it off the client:
 * 1. The marker import below, plus the `src/server/**` rule in vite.config.ts,
 *    makes TanStack Start's import protection fail the build on a client import.
 * 2. The guard below throws if this module is ever evaluated in a browser.
 * 3. tests/server/env-boundary.test.ts scans the source for forbidden imports.
 */
import "@tanstack/react-start/server-only";
import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";
import { EnvValidationError, postgresUrl, throwEnvError } from "../lib/env/shared.ts";

if (typeof window !== "undefined") {
	throw new EnvValidationError(
		"src/server/env.ts is server-only and was loaded in a browser. Call a server function instead.",
	);
}

const isEmail = (value: string) => z.email().safeParse(value).success;

/** An on/off setting written as "true" or "false", with its default when unset. */
const flag = (fallback: boolean) =>
	z
		.enum(["true", "false"], "Use true or false.")
		.default(fallback ? "true" : "false")
		.transform((value) => value === "true");

/** Accepts `hello@example.com` or `Portfolio <hello@example.com>`. */
const emailFrom = z
	.string({ error: (issue) => (issue.input === undefined ? "Required." : undefined) })
	.trim()
	.refine((value) => {
		const named = /^(.+?)\s*<([^<>]+)>$/.exec(value);
		return named?.[2] ? isEmail(named[2]) : isEmail(value);
	}, "Must be an email address, optionally with a name: 'Portfolio <hello@example.com>'.");

export const serverEnvSchema = {
	// Pooled Neon URL (host contains "-pooler"), used by the app at runtime.
	DATABASE_URL: postgresUrl("Required. Set it to your Neon connection string."),
	// Direct (unpooled) Neon URL for migrations. Optional; falls back to DATABASE_URL.
	DATABASE_URL_UNPOOLED: postgresUrl("").optional(),
	EMAIL_PROVIDER: z.enum(["console", "resend"]).optional(),
	RESEND_API_KEY: z.string().trim().startsWith("re_", "Resend API keys start with 're_'.").optional(),
	EMAIL_FROM: emailFrom,

	// Better Auth. The secret signs sessions and tokens: 32+ random characters,
	// e.g. `openssl rand -base64 32`. Rotating it signs everyone out.
	BETTER_AUTH_SECRET: z
		.string({
			error: (issue) =>
				issue.input === undefined ? "Required. Generate one with: openssl rand -base64 32" : undefined,
		})
		.min(32, "Must be at least 32 characters. Generate one with: openssl rand -base64 32"),
	// Public origin of the app, used for links in emails and OAuth callbacks.
	BETTER_AUTH_URL: z.url({
		protocol: /^https?$/,
		error: (issue) => (issue.input === undefined ? "Required, e.g. http://localhost:3000" : "Must be an http(s) URL."),
	}),
	// Optional Google sign-in. Set both or neither; the button only appears when both are set.
	GOOGLE_CLIENT_ID: z.string().trim().min(1).optional(),
	GOOGLE_CLIENT_SECRET: z.string().trim().min(1).optional(),
	// Users with any admin permission must turn on two-factor authentication before
	// they can use the admin area (decision 0126). Off by default.
	AUTH_REQUIRE_ADMIN_2FA: flag(false),
	// Refuse passwords found in Have I Been Pwned's breach corpus on sign-up, reset and
	// change (only 5 characters of the SHA-1 hash leave the server). On by default (0127).
	AUTH_BREACHED_PASSWORD_CHECK: flag(true),
	// Optional Cloudflare Turnstile on register, forgot-password and sign-in-code (0128).
	// Set both or neither; unset, there's no captcha (the honeypot field still applies).
	TURNSTILE_SITE_KEY: z.string().trim().min(1).optional(),
	TURNSTILE_SECRET_KEY: z.string().trim().min(1).optional(),
	// Trusted Types in the CSP (0375): "report" sends them report-only (violations reach
	// /api/csp-report, nothing is blocked), "enforce" blocks a string at a script sink, "off" sends none.
	CSP_TRUSTED_TYPES: z.enum(["report", "enforce", "off"]).default("report"),
	// Optional defaults for `pnpm db:seed admin` (CLI flags override them).
	ADMIN_EMAIL: z.email().optional(),
	ADMIN_PASSWORD: z.string().min(12, "Use at least 12 characters for the admin password.").optional(),
	ADMIN_NAME: z.string().trim().min(1).optional(),
	// Optional default password for `pnpm db:seed demo`'s users (development data).
	DEMO_PASSWORD: z.string().min(12, "Use at least 12 characters for the demo password.").optional(),
	// PostHog feature flags evaluated on this server instead of one request per page render
	// (decision 0154): a Project Secret API Key (phs_...) or Personal API Key (phx_...).
	// Unset: flags are fetched with a 300 ms timeout and cached for 30 s.
	POSTHOG_SECRET_KEY: z
		.string()
		.trim()
		.regex(/^ph[sx]_/, "Use a PostHog Project Secret API Key (phs_...) or Personal API Key (phx_...).")
		.optional(),
	// Sentry source map upload during `pnpm build` (all three or none). Never needed at runtime.
	SENTRY_AUTH_TOKEN: z.string().trim().min(1).optional(),
	SENTRY_ORG: z.string().trim().min(1).optional(),
	SENTRY_PROJECT: z.string().trim().min(1).optional(),
	// Cloudinary (attachments). All three or none; without them uploads are disabled.
	CLOUDINARY_CLOUD_NAME: z
		.string()
		.trim()
		.regex(/^[a-z0-9_-]+$/i, "Use the cloud name from the Cloudinary console.")
		.optional(),
	CLOUDINARY_API_KEY: z.string().trim().regex(/^\d+$/, "Cloudinary API keys are numeric.").optional(),
	CLOUDINARY_API_SECRET: z.string().trim().min(10).optional(),
	/** Top-level folder (public_id prefix) for this app's uploads. */
	CLOUDINARY_FOLDER: z
		.string()
		.trim()
		.regex(/^[a-z0-9_-]+$/i)
		.default("portfolio"),
	/** API and delivery hosts; override only for a proxy or a local stand-in. */
	CLOUDINARY_API_BASE: z.url().default("https://api.cloudinary.com"),
	CLOUDINARY_DELIVERY_BASE: z.url().default("https://res.cloudinary.com"),
	/**
	 * Self-hosted behind a reverse proxy (decision 0344): the request header that carries the client's
	 * IP, set by the proxy and never passed through from the client. Coolify's Traefik: `x-real-ip`;
	 * behind Cloudflare: `cf-connecting-ip`. Unset: the socket's address. Ignored on Vercel.
	 */
	TRUSTED_IP_HEADER: z
		.string()
		.trim()
		.toLowerCase()
		.regex(/^[a-z0-9-]+$/, "A header name, e.g. x-real-ip.")
		.optional(),
	/**
	 * IndexNow's key (decision 0498): served at /indexnow.txt, and sent with the addresses of the
	 * portfolio's pages when a project or post is published, edited while published, unpublished or
	 * deleted, so Bing, Yandex and the others crawl them soon. 8 to 128 letters, digits or dashes:
	 * `openssl rand -hex 16`. Set it only where the site is public; unset, nothing is sent and the file is a 404.
	 */
	INDEXNOW_KEY: z
		.string()
		.trim()
		.regex(/^[A-Za-z0-9-]{8,128}$/, "8 to 128 letters, digits or dashes. Generate one with: openssl rand -hex 16")
		.optional(),
	/** Bearer token for scheduled jobs (/api/cron/*): Vercel Cron or the Docker image's cron.mjs sends it. Unset: the routes answer 404. */
	CRON_SECRET: z.string().trim().min(16).optional(),
	/**
	 * Gemini's API key from Google AI Studio (decision 0378): the AI features (the portfolio's
	 * "Ask about my work", Kharcha's receipt reading, Taskline's summary and subtasks). The free
	 * tier works; Google may use what is sent on it, so private data goes only on a person's click.
	 * Unset: every AI control is hidden and its functions refuse.
	 */
	GEMINI_API_KEY: z.string().trim().min(20, "Use the API key from aistudio.google.com/apikey.").optional(),
	/** Gemini's host; override only for a proxy or a local stand-in. */
	GEMINI_API_BASE: z.url().default("https://generativelanguage.googleapis.com"),
	/** The most AI calls the whole app makes in a day, under the free tier's requests per day. 0: none. */
	AI_DAILY_LIMIT: z.coerce.number().int().min(0).default(200),
	/**
	 * Monetag's push notifications (decision 0301): the service worker served at /sw.js, from the
	 * `sw.js` Monetag gives for the push zone (`self.options = { domain, zoneId }`). Both or neither;
	 * unset, /sw.js is a 404 and the push format can't run.
	 */
	MONETAG_PUSH_DOMAIN: z
		.string()
		.trim()
		.regex(/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i, "Use the domain from Monetag's sw.js, e.g. 3nbf4.com.")
		.optional(),
	MONETAG_PUSH_ZONE: z.string().trim().regex(/^\d+$/, "Use the zoneId number from Monetag's sw.js.").optional(),
	/**
	 * Web push for Taskline's and Kharcha's notifications (decision 0380): the VAPID key pair that
	 * signs every push, from `pnpm exec web-push generate-vapid-keys`. Both or neither; unset, the
	 * opt-in is hidden and nothing is pushed. A new pair ends every device's subscription.
	 */
	VAPID_PUBLIC_KEY: z
		.string()
		.trim()
		.regex(/^[A-Za-z0-9_-]{87}$/, "Use the public key web-push generate-vapid-keys printed (87 characters).")
		.optional(),
	VAPID_PRIVATE_KEY: z
		.string()
		.trim()
		.regex(/^[A-Za-z0-9_-]{43}$/, "Use the private key web-push generate-vapid-keys printed (43 characters).")
		.optional(),
	/** Who the push services may contact about this app's pushes: a mailto: or https: URL. Unset: BETTER_AUTH_URL. */
	VAPID_SUBJECT: z
		.string()
		.trim()
		.regex(/^(?:mailto:\S+@\S+|https:\/\/\S+)$/, "Use mailto:you@example.com or an https: URL.")
		.optional(),
	/**
	 * How long a server function or a server route may take, in ms, before its caller gets
	 * TIMEOUT (504) in the error envelope instead of the platform's own page (decision 0300).
	 * Keep it under the host's limit for a function. 0: no limit.
	 */
	REQUEST_TIMEOUT_MS: z.coerce.number().int().min(0).default(30_000),
	/**
	 * The site's maintenance switch (decision 0308): "true", every page answers 503 with the
	 * maintenance page and every server function refuses with it; `/api/health`, the crons and
	 * the other server routes keep working. Set it on the host and redeploy; unset or "false" is off.
	 */
	MAINTENANCE_MODE: z.stringbool().default(false),
	/**
	 * Whether responses carry `Server-Timing`. Off by default in production: how many queries
	 * a refusal took tells a row that is hidden from one that doesn't exist (decision 0355).
	 * Set it while measuring; the "slow request" log line has the same parts either way.
	 */
	SERVER_TIMING: z.stringbool().optional(),
	/** A request slower than this many ms (to its response's head) leaves a "slow request" log line. 0: never. */
	SLOW_REQUEST_MS: z.coerce.number().int().min(0).default(2_000),
	// taskline:start
	/**
	 * Live Taskline boards (decision 0383): an Ably API key (`appId.keyId:secret`; Marquee's may be
	 * the same). Unset: open project pages poll the project's rev every 10 s instead.
	 */
	TASKLINE_REALTIME_KEY: z
		.string()
		.trim()
		.regex(/^[^:\s]+:\S+$/, "Use the whole key, name and secret, from Ably's dashboard.")
		.optional(),
	// taskline:end
	// marquee:start
	// TMDB's API read token: Marquee's catalogue. Without it the catalogue is "not configured".
	TMDB_READ_TOKEN: z.string().trim().min(20, "Use the API read access token from your TMDB settings.").optional(),
	/** API and image hosts; override only for a proxy or a local stand-in. */
	TMDB_API_BASE: z.url().default("https://api.themoviedb.org/3"),
	TMDB_IMAGE_BASE: z.url().default("https://image.tmdb.org/t/p"),
	/** Where Marquee's relative source templates live, when the player isn't served by this app. */
	MARQUEE_PLAYER_BASE: z.url({ protocol: /^https?$/ }).optional(),
	/** Bearer token for the daily source probe (/api/marquee/probe). Unset: the route answers 404. */
	MARQUEE_PROBE_SECRET: z.string().trim().min(16).optional(),
	/** The realtime service's API key for watch parties (`appId.keyId:secret`). Unset: the party's UI is hidden. */
	MARQUEE_REALTIME_KEY: z
		.string()
		.trim()
		.regex(/^[^:\s]+:\S+$/, "Use the whole key, name and secret, from Ably's dashboard.")
		.optional(),
	/** The e2e suite's stand-in for the realtime service (ws://). Leave unset everywhere else. */
	MARQUEE_REALTIME_URL: z.url({ protocol: /^wss?$/ }).optional(),
	// marquee:end
	// chaal:start
	/** Lichess's hosts (Chaal, decision 0255); override only for a proxy or a local stand-in. */
	LICHESS_API_BASE: z.url({ protocol: /^https?$/ }).default("https://lichess.org"),
	LICHESS_EXPLORER_BASE: z.url({ protocol: /^https?$/ }).default("https://explorer.lichess.org"),
	LICHESS_TABLEBASE_BASE: z.url({ protocol: /^https?$/ }).default("https://tablebase.lichess.org"),
	/** The OAuth client id Chaal sends Lichess: any unique name, e.g. your domain. */
	LICHESS_CLIENT_ID: z
		.string()
		.trim()
		.regex(/^[\w.-]{1,64}$/, "Use letters, digits, dots, dashes or underscores, e.g. your domain.")
		.default("chaal"),
	/**
	 * Seals Lichess tokens at rest (decision 0256): 32 random bytes in base64, e.g.
	 * `openssl rand -base64 32`. Several, comma-separated, rotate it: the first seals, all open.
	 * Unset: connecting Lichess is off; the public features still work.
	 */
	CHAAL_TOKEN_KEY: z
		.string()
		.trim()
		.refine(
			(value) =>
				value
					.split(",")
					.every((key) => /^[A-Za-z0-9+/]{43}=$/.test(key.trim()) && Buffer.from(key.trim(), "base64").length === 32),
			"Use 32 random bytes in base64 (openssl rand -base64 32); several keys are separated by commas.",
		)
		.optional(),
	/** A Lichess personal token with no scopes, server only: the opening explorer refuses calls without one (decision 0255). */
	LICHESS_APP_TOKEN: z
		.string()
		.trim()
		.regex(/^[A-Za-z0-9_]{8,512}$/, "Use a personal API token from lichess.org/account/oauth/token (no scopes needed).")
		.optional(),
	// chaal:end
};

/** The hosts a container may be tried on without TLS (docs/guides/deployment.md, "Locally"). */
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * Whether the app's public address is plain http on a real host: its session cookies would
 * not be `Secure`, and a token in a link would cross the network readable. A production
 * deploy refuses to start with it (src/server/plugins/validate-env.ts, decision 0355).
 */
export const insecureAuthUrl = (url: string): boolean => {
	const { protocol, hostname } = new URL(url);
	return protocol !== "https:" && !LOOPBACK.has(hostname);
};

export const createServerEnv = (runtimeEnv: Record<string, string | undefined>) =>
	createEnv({
		server: serverEnvSchema,
		runtimeEnv,
		emptyStringAsUndefined: true,
		// Cross-field rules: Resend needs its key; Google needs both id and secret.
		createFinalSchema: (shape) =>
			z.object(shape).superRefine((env, ctx) => {
				if (Boolean(env.GOOGLE_CLIENT_ID) !== Boolean(env.GOOGLE_CLIENT_SECRET)) {
					ctx.addIssue({
						code: "custom",
						path: [env.GOOGLE_CLIENT_ID ? "GOOGLE_CLIENT_SECRET" : "GOOGLE_CLIENT_ID"],
						message: "Set both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, or neither.",
					});
				}
				if (Boolean(env.TURNSTILE_SITE_KEY) !== Boolean(env.TURNSTILE_SECRET_KEY)) {
					ctx.addIssue({
						code: "custom",
						path: [env.TURNSTILE_SITE_KEY ? "TURNSTILE_SECRET_KEY" : "TURNSTILE_SITE_KEY"],
						message: "Set both TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY, or neither.",
					});
				}
				const sentryUpload = [env.SENTRY_AUTH_TOKEN, env.SENTRY_ORG, env.SENTRY_PROJECT].filter(Boolean).length;
				if (sentryUpload !== 0 && sentryUpload !== 3) {
					ctx.addIssue({
						code: "custom",
						path: ["SENTRY_AUTH_TOKEN"],
						message: "Set SENTRY_AUTH_TOKEN, SENTRY_ORG and SENTRY_PROJECT together, or none of them.",
					});
				}
				const cloudinary = [env.CLOUDINARY_CLOUD_NAME, env.CLOUDINARY_API_KEY, env.CLOUDINARY_API_SECRET].filter(
					Boolean,
				).length;
				if (cloudinary !== 0 && cloudinary !== 3) {
					ctx.addIssue({
						code: "custom",
						path: ["CLOUDINARY_CLOUD_NAME"],
						message:
							"Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET together, or none of them.",
					});
				}
				if (Boolean(env.MONETAG_PUSH_DOMAIN) !== Boolean(env.MONETAG_PUSH_ZONE)) {
					ctx.addIssue({
						code: "custom",
						path: [env.MONETAG_PUSH_DOMAIN ? "MONETAG_PUSH_ZONE" : "MONETAG_PUSH_DOMAIN"],
						message: "Set both MONETAG_PUSH_DOMAIN and MONETAG_PUSH_ZONE, or neither.",
					});
				}
				if (Boolean(env.VAPID_PUBLIC_KEY) !== Boolean(env.VAPID_PRIVATE_KEY)) {
					ctx.addIssue({
						code: "custom",
						path: [env.VAPID_PUBLIC_KEY ? "VAPID_PRIVATE_KEY" : "VAPID_PUBLIC_KEY"],
						message: "Set both VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY, or neither.",
					});
				}
				if (env.EMAIL_PROVIDER === "resend" && !env.RESEND_API_KEY) {
					ctx.addIssue({
						code: "custom",
						path: ["RESEND_API_KEY"],
						message: "Required when EMAIL_PROVIDER is 'resend'.",
					});
				}
			}),
		onValidationError: throwEnvError("server"),
	});

/** Validated server environment. Validation runs once, when the server starts. */
export const serverEnv = createServerEnv(process.env);
