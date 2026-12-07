import { createServerFn } from "@tanstack/react-start";
import {
	type AccountOption,
	type AdminInvitation,
	type AdminMemberItem,
	type AdminMemberPage,
	addMembersInputSchema,
	deactivateMemberInputSchema,
	invitationIdInputSchema,
	inviteMemberInputSchema,
	reactivateMemberInputSchema,
	searchAccountsInputSchema,
	updateMemberInputSchema,
} from "@/features/taskline/admin/schema";
import { adminMemberList } from "@/features/taskline/admin/search";
import { zodInput } from "@/functions/_lib/validator";
import { requirePermission } from "@/middleware/auth";
import { withServices } from "@/middleware/services";
import * as invitations from "@/server/taskline/admin/invitations";
import * as members from "@/server/taskline/admin/members";

/**
 * /admin/taskline/members (decision 0212): the team is Taskline's own list. Reads take
 * `taskline:read`, changes and invitations `taskline:manage`; each change is audited.
 */

export const listTasklineMembers = createServerFn({ method: "GET" })
	.middleware([requirePermission("taskline:read"), withServices])
	.validator(zodInput(adminMemberList.input))
	.handler(({ data, context }): Promise<AdminMemberPage> => members.list(context, data));

/** The team's active members, for the admin's pickers (a lead, where tasks go). */
// list: bounded, a picker's options: the team's active members with an account, read whole for the lead and reassign pickers.
export const listTasklineMemberOptions = createServerFn({ method: "GET" })
	.middleware([requirePermission("taskline:read"), withServices])
	.handler(({ context }): Promise<{ id: string; name: string }[]> => members.options(context));

/** Accounts not on the team (never guests), by name or email: the "Add people" picker. */
export const searchTasklineAccounts = createServerFn({ method: "GET" })
	.middleware([requirePermission("taskline:manage"), withServices])
	.validator(zodInput(searchAccountsInputSchema))
	.handler(({ data, context }): Promise<AccountOption[]> => members.searchAccounts(context, data.q));

export const addTasklineMembers = createServerFn({ method: "POST" })
	.middleware([requirePermission("taskline:manage"), withServices])
	.validator(zodInput(addMembersInputSchema))
	.handler(({ data, context }): Promise<{ added: number }> => members.add(context, data));

export const updateTasklineMember = createServerFn({ method: "POST" })
	.middleware([requirePermission("taskline:manage"), withServices])
	.validator(zodInput(updateMemberInputSchema))
	.handler(({ data, context }): Promise<AdminMemberItem> => members.update(context, data));

export const setTasklineMemberInactive = createServerFn({ method: "POST" })
	.middleware([requirePermission("taskline:manage"), withServices])
	.validator(zodInput(deactivateMemberInputSchema))
	.handler(({ data, context }): Promise<{ reassigned: number }> => members.deactivate(context, data));

export const setTasklineMemberActive = createServerFn({ method: "POST" })
	.middleware([requirePermission("taskline:manage"), withServices])
	.validator(zodInput(reactivateMemberInputSchema))
	.handler(({ data, context }): Promise<void> => members.reactivate(context, data));

// list: bounded, the open invitations (one per address, deleted a month past their date by the daily job).
export const listTasklineInvitations = createServerFn({ method: "GET" })
	.middleware([requirePermission("taskline:read"), withServices])
	.handler(({ context }): Promise<AdminInvitation[]> => invitations.list(context));

export const inviteTasklineMember = createServerFn({ method: "POST" })
	.middleware([requirePermission("taskline:manage"), withServices])
	.validator(zodInput(inviteMemberInputSchema))
	.handler(({ data, context }): Promise<AdminInvitation> => invitations.invite(context, data));

export const resendTasklineInvitation = createServerFn({ method: "POST" })
	.middleware([requirePermission("taskline:manage"), withServices])
	.validator(zodInput(invitationIdInputSchema))
	.handler(({ data, context }): Promise<void> => invitations.resend(context, data));

export const revokeTasklineInvitation = createServerFn({ method: "POST" })
	.middleware([requirePermission("taskline:manage"), withServices])
	.validator(zodInput(invitationIdInputSchema))
	.handler(({ data, context }): Promise<void> => invitations.revoke(context, data));
