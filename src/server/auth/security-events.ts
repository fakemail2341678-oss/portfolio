import "@tanstack/react-start/server-only";
import { getRequest } from "@tanstack/react-start/server";
import type { AuditAction, AuditValues } from "@/features/audit/schema";
import { recordAudit } from "@/server/audit/record";
import type { Db } from "@/server/db/types";
import type { SecurityNoticeKind } from "@/server/email/templates/emails";
import { errorFields, log } from "@/server/log";
import { CLIENT_IP_HEADER, trustedClientIp } from "./client-ip";

/**
 * The user's own security changes in the audit log (decision 0440): a password changed, reset
 * or added, two-factor turned on or off, a passkey added or removed, the address changed, and
 * Google linked or unlinked. Each row is the user acting on their own account (target `user`),
 * with the client's IP and browser, so a change made from somewhere unexpected can be found.
 */

/** A change to how someone signs in, as its audit row records it. */
export type SecurityEvent = {
	action: AuditAction;
	user: { id: string; email: string };
	/** The request's headers: the IP (`x-client-ip`, set by the auth route) and the user agent are read from them. */
	headers?: Headers | null;
	before?: AuditValues;
	after?: AuditValues;
};

/** The row each security notice's change writes (the notices: src/server/email/templates/emails.tsx). */
export const NOTICE_EVENTS: Record<SecurityNoticeKind, Pick<SecurityEvent, "action" | "after">> = {
	"two-factor-enabled": { action: "account.two-factor-enable" },
	"two-factor-disabled": { action: "account.two-factor-disable" },
	"password-set": { action: "account.password-set" },
	"google-linked": { action: "account.link", after: { provider: "google" } },
	"google-unlinked": { action: "account.unlink", after: { provider: "google" } },
	"passkey-added": { action: "account.passkey-add" },
	"passkey-removed": { action: "account.passkey-remove" },
};

/** The endpoints whose success is a security change with no notice of its own. */
const QUIET_PATHS: Readonly<Record<string, AuditAction>> = {
	"/change-password": "account.password-change",
};

/** The audit action a Better Auth endpoint's success records when no notice does, or null. */
export const quietSecurityAction = (path: string): AuditAction | null => QUIET_PATHS[path] ?? null;

/** The most of a user agent a row keeps. */
export const USER_AGENT_LENGTH = 512;

/** The client's IP: the auth route's header, else the current request's trusted address (a server function). */
function clientIp(headers: Headers | null | undefined): string | null {
	const header = headers?.get(CLIENT_IP_HEADER);
	if (header) return header;
	try {
		return trustedClientIp(getRequest()) ?? null;
	} catch {
		// Outside a request (a script, a test): no address.
		return null;
	}
}

/**
 * Writes the event's audit row. It never fails the sign-in change it records: a write that
 * fails is logged, and the change stands.
 */
export async function recordSecurityEvent(db: Db, event: SecurityEvent): Promise<void> {
	try {
		const userAgent = event.headers?.get("user-agent")?.slice(0, USER_AGENT_LENGTH) || null;
		await recordAudit(
			db,
			{ id: event.user.id, ip: clientIp(event.headers), userAgent },
			{
				action: event.action,
				target: { type: "user", id: event.user.id, label: event.user.email },
				before: event.before ?? null,
				after: event.after ?? null,
			},
		);
	} catch (error) {
		log("error", "security event not recorded", { action: event.action, userId: event.user.id, ...errorFields(error) });
	}
}
