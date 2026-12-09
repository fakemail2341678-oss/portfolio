// biome-ignore lint/style/noRestrictedImports: a type only, erased at build: the standard allows it, the lint rule cannot tell
import type { Permission } from "@/features/rbac/lib/permissions";

/**
 * The own-records scope (decision 0444): a write a role holds on every record of a
 * feature (`all`) or only on the records the user created (`own`, the record's
 * `createdBy`). The server decides with these (`src/server/rbac/own.ts`), and the UI
 * offers what they allow; both sides read the feature's scopes from one constant:
 *
 *   export const TEST_CRUD_SCOPES = {
 *     edit: { all: "test-crud:update", own: "test-crud:update-own" },
 *     delete: { all: "test-crud:delete", own: "test-crud:delete-own" },
 *   } as const satisfies RecordScopes;
 */
export type OwnScope = { all: Permission; own: Permission };

/** A feature's two scoped writes: editing and deleting its records. */
export type RecordScopes = { edit: OwnScope; delete: OwnScope };

/** What the caller may do to one record, as the server worked it out: a list row's and a detail's flags. */
export type RecordAccess = { canEdit: boolean; canDelete: boolean };

/** A record's flags from its row: what a repository gets from its service (`recordAccess`) and calls on each row it sends. */
export type RecordAccessOf = (record: { createdBy: string | null }) => RecordAccess;

/** Whether `granted` allows the write on a record `createdBy` made, for the user `userId`. */
export const allowsRecord = (
	granted: ReadonlyArray<string>,
	scope: OwnScope,
	userId: string,
	createdBy: string | null,
): boolean =>
	granted.includes(scope.all) || (createdBy !== null && createdBy === userId && granted.includes(scope.own));

/** Whether `granted` allows the write on some records (every one, or the user's own): the page or action is offered. */
export const allowsSome = (granted: ReadonlyArray<string>, scope: OwnScope): boolean =>
	granted.includes(scope.all) || granted.includes(scope.own);
