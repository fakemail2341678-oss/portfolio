import { collectionPer, crudCollection } from "@/lib/crud/collection";
import { kharchaKeys } from "../keys";
import type { GroupThread, GroupView } from "../types";
import { type MemberRow, memberRow } from "./lib/member-row";

/**
 * A group's page as TanStack DB collections (decision 0329), over the group threads the caller
 * has read: the group itself, one row per thread, so its new name, colour, dates, split and
 * archiving show in its header and tabs at once; and each group's members, so a friend added
 * shows at once in the settings tab, marked "Saving" until the server confirms (PLAN 15.6's
 * access changes). Pages below the shell's `<DbScope>` import them, never a route or `queries.ts`.
 */

/** Every group whose page the caller has read. */
export const groupRows = collectionPer((userId: string) =>
	crudCollection<GroupView>(`kharcha-groups:${userId}`, kharchaKeys.groupThreads(userId), (cached) => {
		const thread = cached as GroupThread | undefined;
		return thread?.group ? [thread.group] : [];
	}),
);

/** One group's members, current and former. */
export const groupMemberRows = collectionPer((userId: string, groupId: string) =>
	crudCollection<MemberRow>(
		`kharcha-members:${userId}:${groupId}`,
		kharchaKeys.groupThread(userId, groupId),
		(cached) => ((cached as GroupThread | undefined)?.group.members ?? []).map(memberRow),
	),
);
