/**
 * Neon's copy-paste connection strings use `sslmode=require`. pg 8 already treats
 * `prefer`, `require` and `verify-ca` as `verify-full`, but prints a security warning
 * because pg 9 will switch them to weaker libpq semantics. Rewriting to `verify-full`
 * keeps today's (certificate-verifying) behavior, silences the warning and survives
 * the pg 9 upgrade. Neon serves publicly trusted certificates, so verify-full works.
 *
 * Pure function with no server-only imports, so drizzle.config.ts can use it too.
 */
const WEAK_SSL_MODES = new Set(["prefer", "require", "verify-ca"]);

/** The connection string with a weak `sslmode` raised to `verify-full` (unless it asks for libpq compatibility). */
export const withVerifiedSsl = (connectionString: string): string => {
	const url = new URL(connectionString);
	const mode = url.searchParams.get("sslmode");
	if (mode && WEAK_SSL_MODES.has(mode) && !url.searchParams.has("uselibpqcompat")) {
		url.searchParams.set("sslmode", "verify-full");
	}
	return url.toString();
};

/** Neon's PgBouncer: its host ends in `-pooler` (the pooled connection string). */
export const isPooled = (connectionString: string): boolean =>
	new URL(connectionString).hostname.split(".")[0]?.endsWith("-pooler") ?? false;

/**
 * Limits sent when a connection opens (decision 0302): a statement is cancelled after 15 s
 * (`57014`, a TIMEOUT to the caller) and a transaction left idle is closed after 30 s, so a
 * slow query or a forgotten transaction can't hold locks. PgBouncer refuses these startup
 * parameters, so over Neon's pooler they are none: there the role carries them
 * (`alter role … set statement_timeout`, docs/guides/database.md, and `pnpm diagnose` says
 * when they are missing).
 */
export const sessionLimits = (connectionString: string) =>
	isPooled(connectionString) ? {} : { statement_timeout: 15_000, idle_in_transaction_session_timeout: 30_000 };
