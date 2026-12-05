import "@tanstack/react-start/server-only";

/**
 * The admin plugin's HTTP endpoints, all turned off (Better Auth answers 404).
 * Users, roles and bans are managed through src/functions/rbac.ts, whose service
 * enforces the rules (no self-escalation, always one active admin); calling these
 * directly would skip them. The plugin stays for its `role`/`banned` fields and
 * sign-in checks, and server code can still call `auth.api.*` (decision 0112).
 * tests/server/auth-disabled-paths.test.ts fails if a Better Auth upgrade adds one.
 */
export const DISABLED_ADMIN_PATHS = [
	"/admin/ban-user",
	"/admin/create-user",
	"/admin/get-user",
	"/admin/has-permission",
	"/admin/impersonate-user",
	"/admin/list-users",
	"/admin/list-user-sessions",
	"/admin/remove-user",
	"/admin/revoke-user-session",
	"/admin/revoke-user-sessions",
	"/admin/set-role",
	"/admin/set-user-password",
	"/admin/stop-impersonating",
	"/admin/unban-user",
	"/admin/update-user",
];

/**
 * The anonymous plugin's own deletion endpoint, turned off (decision 0185): guests are
 * deleted by the daily cleanup (src/server/routes/cron-guests.ts), which also queues
 * their uploads, and by a claim once they sign up or in. The plugin's delete would
 * skip both (it goes straight to the adapter).
 */
export const DISABLED_GUEST_PATHS = ["/delete-anonymous-user"];

/**
 * The email-code plugin's endpoints other than sending a sign-in code and signing in
 * with it, turned off (decision 0354). The app verifies addresses, resets passwords and
 * changes emails through links; these alternatives were unused, and a code that verifies
 * an address would also start a session without the second factor.
 * tests/server/auth-disabled-paths.test.ts fails if a Better Auth upgrade adds one.
 */
export const DISABLED_EMAIL_CODE_PATHS = [
	"/email-otp/check-verification-otp",
	"/email-otp/verify-email",
	"/email-otp/request-password-reset",
	"/forget-password/email-otp",
	"/email-otp/reset-password",
	"/email-otp/request-email-change",
	"/email-otp/change-email",
];

/**
 * The passkey plugin's endpoints that no page calls, turned off over HTTP (decision 0374):
 * the account page lists passkeys through `getAccountSecurity` (`auth.api.listPasskeys`), and a
 * passkey keeps the name it was added with. Adding, removing and signing in stay open.
 * tests/server/auth-disabled-paths.test.ts fails if an upgrade adds one.
 */
export const DISABLED_PASSKEY_PATHS = ["/passkey/list-user-passkeys", "/passkey/update-passkey"];

/**
 * Better Auth's own endpoints that no page calls, turned off over HTTP (decision 0355):
 * each one is something a stolen session could use. `auth.api.*` still reaches the ones the
 * server calls (listing accounts, revoking a session by its token).
 * - Google's tokens (`/get-access-token`, `/refresh-token`, `/account-info`): the app keeps
 *   them only to link the account.
 * - Session tokens (`/list-sessions`, `/revoke-session`): the browser knows sessions by id
 *   (decision 0114).
 * - `/verify-password`: a way to guess the password from inside a session.
 * - `/delete-user/callback`: a GET that deletes; the link in the email opens a page that
 *   asks first (decision 0129).
 * - Two-factor codes by email: never sent, so nothing to check.
 *
 * tests/server/auth-disabled-paths.test.ts lists what stays open, so an upgrade that adds an
 * endpoint fails until someone decides.
 */
export const DISABLED_UNUSED_PATHS = [
	"/account-info",
	"/delete-user/callback",
	"/get-access-token",
	"/list-accounts",
	"/list-sessions",
	"/refresh-token",
	"/revoke-session",
	"/revoke-sessions",
	"/two-factor/send-otp",
	"/two-factor/verify-otp",
	"/update-session",
	"/verify-password",
];
