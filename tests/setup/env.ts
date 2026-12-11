// learn:start baseline
/**
 * Baseline server env for tests. Modules like src/server/env.ts validate
 * process.env when imported, so every test file starts from a valid config.
 * Individual tests still override values (vi.stubEnv) to test failures. The values
 * are set, not defaulted, so a shell or CI env (e.g. CI's VITE_APP_TITLE) can't
 * change what the tests expect.
 */
const defaults: Record<string, string> = {
	DATABASE_URL: "postgres://user:pass@localhost:5432/test",
	EMAIL_FROM: "Portfolio <hello@example.com>",
	BETTER_AUTH_SECRET: "test-secret-that-is-at-least-32-characters-long",
	BETTER_AUTH_URL: "http://localhost:3000",
	VITE_APP_TITLE: "Portfolio",
	VITE_SITE_URL: "http://localhost:3000",
};

for (const [key, value] of Object.entries(defaults)) process.env[key] = value;
// learn:end baseline

/**
 * Optional services are off, as on CI, whatever a developer's .env holds: a PostHog or
 * Sentry key there made the "without a key" tests fail locally. Tests that need one
 * turn it on with vi.stubEnv.
 */
const OFF = [
	// The developer's own accounts and settings, which CI never has: with them, a Kharcha digest
	// test sent its email through Resend's real API, and the CSP's Cloudinary and Turnstile
	// origins were covered on a laptop only (decision 0364).
	"EMAIL_PROVIDER",
	"RESEND_API_KEY",
	"GOOGLE_CLIENT_ID",
	"GOOGLE_CLIENT_SECRET",
	"AUTH_REQUIRE_ADMIN_2FA",
	"AUTH_BREACHED_PASSWORD_CHECK",
	"TURNSTILE_SITE_KEY",
	"TURNSTILE_SECRET_KEY",
	"CSP_TRUSTED_TYPES",
	"CLOUDINARY_CLOUD_NAME",
	"CLOUDINARY_API_KEY",
	"CLOUDINARY_API_SECRET",
	"CLOUDINARY_FOLDER",
	"CLOUDINARY_API_BASE",
	"CLOUDINARY_DELIVERY_BASE",
	"CRON_SECRET",
	"INDEXNOW_KEY",
	"SENTRY_AUTH_TOKEN",
	"SENTRY_ORG",
	"SENTRY_PROJECT",
	"ADMIN_EMAIL",
	"ADMIN_PASSWORD",
	"ADMIN_NAME",
	"DEMO_PASSWORD",
	"DATABASE_URL_UNPOOLED",
	"VITE_POSTHOG_KEY",
	"VITE_MONETAG_TAG_URL",
	"VITE_MONETAG_ZONE",
	"VITE_X_HANDLE",
	"MONETAG_PUSH_DOMAIN",
	"MONETAG_PUSH_ZONE",
	"VITE_POSTHOG_HOST",
	"POSTHOG_SECRET_KEY",
	"VITE_SENTRY_DSN",
	"VITE_SENTRY_DEV_TRACING",
	"TASKLINE_REALTIME_KEY", // @taskline
	"TMDB_READ_TOKEN", // @marquee
	"MARQUEE_PLAYER_BASE", // @marquee
	"MARQUEE_PROBE_SECRET", // @marquee
	"MARQUEE_REALTIME_KEY", // @marquee
	"MARQUEE_REALTIME_URL", // @marquee
	"CHAAL_TOKEN_KEY", // @chaal
	"LICHESS_APP_TOKEN", // @chaal
	"LICHESS_API_BASE", // @chaal
	"LICHESS_EXPLORER_BASE", // @chaal
	"LICHESS_TABLEBASE_BASE", // @chaal
	"LICHESS_CLIENT_ID", // @chaal
];
for (const key of OFF) delete process.env[key];
