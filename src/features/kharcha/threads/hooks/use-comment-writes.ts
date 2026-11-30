import { useSuspenseQuery } from "@tanstack/react-query";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { updateRows } from "@/lib/crud/collection";
import { m } from "@/paraglide/messages";
import { kharchaKeys } from "../../keys";
import { parseThread, type Reaction, type ThreadKey } from "../../lib/notifications";
import { kharchaMeQueryOptions, kharchaMutations } from "../../queries";
import type { CommentView, MentionHandle, ThreadTalk } from "../../types";
import { changeExpense, dropLines, type LineScope, type Places, showLine, threadsOf } from "../lib/places";
import { commentLine, predictedComment, toggleReaction } from "../lib/predict";
import { usePlaces } from "./use-places";

/**
 * A thread's comments on the write engine (decision 0328). Each change shows at once where the
 * comment is: a line of a group's or a friend's thread, or the list under an expense. Comments
 * are plain text drawn by `commentParts`, so a new one shows as the server will send it.
 */

/** Who a thread is between, for the threads its lines show in (an expense's comments are on its page). */
const scopeOf = (thread: ThreadKey): LineScope => {
	const { kind, id } = parseThread(thread);
	return kind === "g" ? { groupId: id, people: [] } : { groupId: null, people: kind === "f" ? [id] : [] };
};

/** The comment changed in place wherever it shows (a draft: change it, return nothing). */
function changeComment(places: Places, thread: ThreadKey, commentId: string, edit: (comment: CommentView) => void) {
	const { kind, id } = parseThread(thread);
	if (kind === "e") {
		changeExpense(places, id, (expense) => {
			const comment = expense.comments.find((each) => each.id === commentId);
			if (comment) edit(comment);
		});
		return;
	}
	for (const lines of threadsOf(scopeOf(thread), places)) {
		updateRows(lines, [commentId], (row) => {
			if (row.type === "comment") edit(row.comment);
		});
	}
}

/** The handles of the people a comment mentions, as the server keeps them (those in the thread). */
const handlesOf = (ids: ReadonlyArray<string>, people: ReadonlyArray<MentionHandle>): MentionHandle[] =>
	ids.flatMap((id) => people.filter((person) => person.id === id).slice(0, 1));

/**
 * The composer's send: the comment shows at once at the end of its thread (or under its
 * expense), marked "saving", with the id the browser made, so a send tried again after a lost
 * answer finds it. `onRefused` gets the text back.
 */
export function useSendComment(userId: string, talk: ThreadTalk, onRefused: (body: string, error: Error) => void) {
	const places = usePlaces(userId);
	const { data: me } = useSuspenseQuery(kharchaMeQueryOptions(userId));
	const handles = talk.mentionable.map((person) => ({ id: person.id, handle: person.handle }));
	return useCrudMutation(kharchaMutations.comment(), {
		invalidate: [kharchaKeys.user(userId)],
		optimistic: (input) => {
			if (!input.id) return;
			const comment = predictedComment(
				{ id: input.id, body: input.body, mentions: handlesOf(input.mentions ?? [], handles), author: me.person },
				new Date().toISOString(),
			);
			const { kind, id } = parseThread(talk.thread);
			if (kind === "e") {
				changeExpense(places, id, (expense) => {
					expense.comments.push(comment);
				});
			} else {
				showLine(places, scopeOf(talk.thread), commentLine(comment, me.today), "create");
			}
		},
		onFailure: (error, input) => onRefused(input.body, error),
	});
}

/**
 * A comment's own writes: its author's edit and delete (with Undo, in place of a confirm), and
 * anyone's reaction, each shown at once. `onEditRefused` gets the edit's text back.
 */
export function useCommentWrites(
	userId: string,
	thread: ThreadKey,
	mentionable: ReadonlyArray<MentionHandle>,
	onEditRefused: (body: string, error: Error) => void,
) {
	const places = usePlaces(userId);
	const invalidate = [kharchaKeys.user(userId)];
	const edit = useCrudMutation(kharchaMutations.editComment(), {
		invalidate,
		optimistic: (input) =>
			changeComment(places, thread, input.commentId, (comment) => {
				comment.body = input.body;
				comment.mentions = handlesOf(input.mentions ?? [], mentionable);
				comment.editedAt = new Date().toISOString();
			}),
		onFailure: (error, input) => onEditRefused(input.body, error),
	});
	const remove = useCrudMutation(kharchaMutations.deleteComment(), {
		invalidate,
		optimistic: (commentId) => {
			const { kind, id } = parseThread(thread);
			if (kind === "e") {
				changeExpense(places, id, (expense) => {
					expense.comments = expense.comments.filter((comment) => comment.id !== commentId);
				});
			} else {
				dropLines(places, scopeOf(thread), [commentId]);
			}
		},
		undo: () => m.kharcha_comment_deleted(),
	});
	const react = useCrudMutation(kharchaMutations.react(), {
		invalidate,
		optimistic: (input) =>
			changeComment(places, thread, input.commentId, (comment) =>
				toggleReaction(comment, input.emoji as Reaction, input.on),
			),
	});
	return { edit, remove, react };
}
