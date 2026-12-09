import { useCrudCollection } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { insertRows, updateRows } from "@/lib/crud/collection";
import { m } from "@/paraglide/messages";
import { kharchaKeys } from "../../keys";
import { kharchaMutations } from "../../queries";
import type { UpdateGroupInput } from "../../schema";
import type { FriendView } from "../../types";
import { groupMemberRows, groupRows } from "../collection";

/**
 * A group's own writes on the write engine (decision 0329): its details show at once in its
 * header and tabs (`groupRows`), saved at their version; archiving shows at once with Undo (in
 * place of a confirm), bringing it back at once. `onSaveFailure` puts a refused save on the
 * form, which stays open beside the change. Balances and rights stay the server's until the
 * refetch: a new "simplify" changes the suggestions once it lands.
 */
export function useGroupWrites(userId: string, onSaveFailure?: (error: Error, input: UpdateGroupInput) => void) {
	const groups = useCrudCollection(groupRows(userId));
	const invalidate = [kharchaKeys.user(userId)];
	const save = useCrudMutation(kharchaMutations.updateGroup(), {
		invalidate,
		optimistic: (input) =>
			updateRows(groups, [input.groupId], (row) => {
				row.name = input.name;
				row.kind = input.kind;
				row.currency = input.currency;
				row.color = input.color;
				if (input.icon) row.icon = input.icon;
				row.startOn = input.startOn;
				row.endOn = input.endOn;
				row.settings.defaultSplit = input.defaultSplit;
				if (input.payerOnly !== undefined) row.settings.payerOnly = input.payerOnly;
				// Simplify stays the server's until it lands: the suggestions shown are worked out by it.
			}),
		...(onSaveFailure ? { onFailure: onSaveFailure } : {}),
	});
	const archived = (groupId: string, value: boolean) =>
		updateRows(groups, [groupId], (row) => {
			row.archived = value;
		});
	const archive = useCrudMutation(kharchaMutations.archiveGroup(), {
		invalidate,
		optimistic: (input) => archived(input.groupId, input.archived),
		undo: () => m.kharcha_balances_archived(),
	});
	const unarchive = useCrudMutation(kharchaMutations.archiveGroup(), {
		invalidate,
		optimistic: (input) => archived(input.groupId, input.archived),
	});
	return { save, archive, unarchive };
}

/**
 * A group's members' writes (decision 0329; an access change). A friend added shows
 * at once in the members (`groupMemberRows`), marked "Saving" until the server confirms; sent
 * again after it landed, they are in the group and nothing more happens. Waiting, each with
 * its reason: someone new (the server makes the person, and an address merges into whoever has
 * it), removing a member and leaving (behind their confirms: a row that has left can't be
 * marked pending, and the server checks the balances).
 */
export function useMemberWrites(userId: string, groupId: string, friends: ReadonlyArray<FriendView>) {
	const members = useCrudCollection(groupMemberRows(userId, groupId));
	const invalidate = [kharchaKeys.user(userId)];
	const add = useCrudMutation(kharchaMutations.addMember(), {
		invalidate,
		optimistic: ({ personId }) => {
			if (members.has(personId)) {
				updateRows(members, [personId], (row) => {
					row.leftAt = null;
					row.role = "member";
				});
				return;
			}
			const friend = friends.find((each) => each.person.id === personId);
			if (friend) {
				insertRows(members, [
					{ id: personId, person: friend.person, role: "member", joinedAt: new Date().toISOString(), leftAt: null },
				]);
			}
		},
	});
	// The dialog shows a refusal on its fields.
	const addNew = useCrudMutation(kharchaMutations.addNewMember(), { invalidate, onFailure: () => undefined });
	const remove = useCrudMutation(kharchaMutations.removeMember(), { invalidate });
	const leave = useCrudMutation(kharchaMutations.leaveGroup(), { invalidate });
	return { members, add, addNew, remove, leave };
}
