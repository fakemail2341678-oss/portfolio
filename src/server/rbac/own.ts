import "@tanstack/react-start/server-only";
import type { Actor } from "@/features/rbac/types";
import { allowsRecord, type OwnScope, type RecordAccessOf, type RecordScopes } from "@/lib/crud/access";
import { ruleError } from "@/lib/errors";
import { m } from "@/paraglide/messages";
import { log } from "@/server/log";

/**
 * The own-records scope on the server (decision 0444). The function's guard lets in
 * both permissions of a scope (`requireAnyPermission`); the service then refuses a
 * write on records that aren't the caller's when they hold only the `own` one
 * (`assertOwnRecords`), and every row it sends says what the caller may do to it
 * (`recordAccess`), so the list offers only that. Admins hold every permission.
 */

type Who = Pick<Actor, "id" | "isAdmin" | "permissions">;

const allows = (actor: Who, scope: OwnScope, createdBy: string | null) =>
	actor.isAdmin || allowsRecord(actor.permissions, scope, actor.id, createdBy);

/** The flags of each record the actor reads: hand it to the repository, which spreads it into every DTO. */
export const recordAccess =
	(actor: Who, scopes: RecordScopes): RecordAccessOf =>
	(record) => ({
		canEdit: allows(actor, scopes.edit, record.createdBy),
		canDelete: allows(actor, scopes.delete, record.createdBy),
	});

/**
 * Refuses (FORBIDDEN, with a message for the toast) a write on records the actor may not
 * change. With the scope's `all` nothing is read; with only `own`, `creators` reads the
 * records' `createdBy` (a repository's `createdByOf`) and every one must be the actor's.
 * Ids that match no record are left to the write (NOT_FOUND, or ignored by a delete).
 * Call it inside the write's transaction, before the write. A record's creator never
 * changes, so no lock is needed.
 */
export async function assertOwnRecords(
	actor: Who,
	scope: OwnScope,
	creators: () => Promise<ReadonlyArray<string | null>>,
): Promise<void> {
	if (actor.isAdmin || actor.permissions.includes(scope.all)) return;
	const notOwn = actor.permissions.includes(scope.own)
		? (await creators()).filter((createdBy) => !allows(actor, scope, createdBy)).length
		: null;
	if (notOwn === 0) return;
	log("warn", "authz.denied", { required: [scope.all], own: scope.own, ...(notOwn === null ? {} : { notOwn }) });
	throw ruleError("FORBIDDEN", `Missing permission: ${scope.all}`, m.rbac_error_not_own());
}
