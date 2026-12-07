// @vitest-environment jsdom
import { DbProvider } from "@tanstack/react-db";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCrudCollection, useLiveRows, useRowMarks } from "@/components/crud/use-crud-collection";
import { kharchaKeys } from "@/features/kharcha/keys";
import { groupThreadRows } from "@/features/kharcha/threads/collection";
import { useCommentWrites, useSendComment } from "@/features/kharcha/threads/hooks/use-comment-writes";
import { inThreadOrder } from "@/features/kharcha/threads/lib/predict";
import { newId } from "@/lib/crud/write";
import { writeMarks } from "@/lib/crud/write-marks";
import { AppError } from "@/lib/errors";
import { createDbClient } from "@/lib/tanstack-db";
import {
	sampleKharchaComment,
	sampleKharchaGroupThread,
	sampleKharchaMe,
	sampleKharchaSession,
} from "../../../.storybook/mocks/kharcha";

/**
 * Kharcha's comments on the write engine (decision 0328), as a group's thread makes them: a
 * new comment shows at once at the end of the thread with the id it sends, and a refusal takes
 * it out and gives its text back; a lost answer is tried again with the line still there; a
 * reaction counts at once; a delete leaves at once and waits for its Undo window. The functions
 * modules are replaced: they import server code that only Start's compiler strips.
 */
const server = vi.hoisted(() => ({
	createKharchaComment: vi.fn<(options: { data: unknown }) => Promise<unknown>>(),
	updateKharchaComment: vi.fn<(options: { data: unknown }) => Promise<unknown>>(),
	deleteKharchaComment: vi.fn<(options: { data: unknown }) => Promise<unknown>>(),
	reactKharchaComment: vi.fn<(options: { data: unknown }) => Promise<unknown>>(),
}));
vi.mock("@/functions/kharcha/conversations", () => server);
vi.mock("@/functions/kharcha/budgets", () => ({}));
vi.mock("@/functions/kharcha/expenses", () => ({}));
vi.mock("@/functions/kharcha/friends", () => ({}));
vi.mock("@/functions/kharcha/groups", () => ({}));
vi.mock("@/functions/kharcha/insights", () => ({}));
vi.mock("@/functions/kharcha/invites", () => ({}));
vi.mock("@/functions/kharcha/join", () => ({}));
vi.mock("@/functions/kharcha/lists", () => ({}));
vi.mock("@/functions/kharcha/me", () => ({}));
vi.mock("@/functions/kharcha/payments", () => ({}));
vi.mock("@/functions/kharcha/receipts", () => ({}));
vi.mock("@/functions/kharcha/recurring", () => ({}));
vi.mock("@/functions/kharcha/settle", () => ({}));
vi.mock("@/functions/kharcha/spend", () => ({}));
vi.mock("@/functions/kharcha/threads", () => ({}));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn(), dismiss: vi.fn() }) }));

const USER = sampleKharchaSession.user.id;
const GROUP = sampleKharchaGroupThread.group.id;
const thread = `g:${GROUP}` as const;
const talk = { ...sampleKharchaGroupThread.talk, thread };

const setup = async () => {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { gcTime: Number.POSITIVE_INFINITY, retry: false } },
	});
	queryClient.setQueryData(kharchaKeys.me(USER), sampleKharchaMe);
	queryClient.setQueryData(kharchaKeys.groupThread(USER, GROUP), sampleKharchaGroupThread);
	const db = createDbClient(queryClient);
	await db.collection(groupThreadRows(USER, GROUP)).preload();
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>
			<DbProvider client={db}>{children}</DbProvider>
		</QueryClientProvider>
	);
	const refused = vi.fn<(body: string, error: Error) => void>();
	/** The composer's send, a comment's own writes, and the thread's lines as the page shows them. */
	const view = renderHook(
		() => {
			const lines = useCrudCollection(groupThreadRows(USER, GROUP));
			return {
				send: useSendComment(USER, talk, refused),
				writes: useCommentWrites(USER, thread, talk.mentionable, refused),
				items: inThreadOrder(useLiveRows(lines, sampleKharchaGroupThread.items), sampleKharchaGroupThread.items),
				markOf: useRowMarks(lines),
			};
		},
		{ wrapper },
	).result;
	return { view, refused };
};

const sent = (stub: (typeof server)[keyof typeof server], call = 0) =>
	(stub.mock.calls[call]?.[0] as { data: Record<string, unknown> } | undefined)?.data;
const comments = (items: ReadonlyArray<{ type: string; id: string }>) =>
	items.filter((item) => item.type === "comment").map((item) => item.id);

beforeEach(() => {
	for (const stub of Object.values(server)) stub.mockReset();
	vi.mocked(toast.error).mockClear();
	vi.mocked(toast).mockClear();
});
afterEach(() => writeMarks.setState(() => []));

describe("a comment sent from the composer", () => {
	it("shows at once at the end of the thread with the id it sends; refused, it leaves and its text comes back", async () => {
		const { view, refused } = await setup();
		let refuse = (_error: unknown) => {};
		server.createKharchaComment.mockReturnValue(new Promise((_, reject) => (refuse = reject)));
		const id = newId();
		act(() => view.current.send.mutate({ id, thread, body: "Boat at six", mentions: [] }));
		await waitFor(() => expect(comments(view.current.items)).toContain(id));
		expect(comments(view.current.items).at(-1)).toBe(id);
		expect(sent(server.createKharchaComment)?.id).toBe(id);
		const line = view.current.items.find((item) => item.id === id);
		expect(line?.type === "comment" && line.comment).toMatchObject({
			body: "Boat at six",
			author: sampleKharchaMe.person,
			can: { edit: true, delete: true, react: true },
		});
		if (line) expect(view.current.markOf(line)?.state).toBe("saving");
		const error = new AppError("RATE_LIMITED", "Too many");
		await act(async () => refuse(error));
		await waitFor(() => expect(comments(view.current.items)).not.toContain(id));
		expect(refused).toHaveBeenCalledWith("Boat at six", error);
	});

	it("a lost answer sends the same comment again, with the same id, and the line stays meanwhile", async () => {
		const { view } = await setup();
		server.createKharchaComment
			.mockRejectedValueOnce(new TypeError("fetch failed"))
			.mockReturnValue(new Promise(() => {}));
		const id = newId();
		act(() => view.current.send.mutate({ id, thread, body: "Boat at six", mentions: [] }));
		await waitFor(() => expect(server.createKharchaComment).toHaveBeenCalledTimes(1));
		expect(comments(view.current.items)).toContain(id);
		// The engine's first wait is a second; the same comment goes again.
		await waitFor(() => expect(server.createKharchaComment).toHaveBeenCalledTimes(2), { timeout: 3000 });
		expect(sent(server.createKharchaComment, 1)).toEqual(sent(server.createKharchaComment, 0));
		expect(comments(view.current.items)).toContain(id);
		expect(toast.error).not.toHaveBeenCalled();
	});
});

describe("a comment's own writes", () => {
	const commentId = sampleKharchaComment.id;
	const current = (items: ReadonlyArray<(typeof sampleKharchaGroupThread.items)[number]>) => {
		const line = items.find((item) => item.id === commentId);
		return line?.type === "comment" ? line.comment : undefined;
	};

	it("a reaction counts at once, the caller's", async () => {
		const { view } = await setup();
		const before = current(view.current.items)?.reactions.find((reaction) => reaction.emoji === "🎉");
		let land = (_comment: unknown) => {};
		server.reactKharchaComment.mockReturnValue(new Promise((resolve) => (land = resolve)));
		act(() => view.current.writes.react.mutate({ commentId, emoji: "🎉", on: true }));
		await waitFor(() =>
			expect(current(view.current.items)?.reactions.find((reaction) => reaction.emoji === "🎉")).toMatchObject({
				count: (before?.mine ? 0 : 1) + (before?.count ?? 0),
				mine: true,
			}),
		);
		// It lands, so the comment's row is free for the next write (one at a time per row).
		await act(async () => land(sampleKharchaComment));
		await waitFor(() => expect(view.current.writes.react.isSuccess).toBe(true));
	});

	it("an edit shows at once and, refused, goes back and gives its text back", async () => {
		const { view, refused } = await setup();
		let refuse = (_error: unknown) => {};
		server.updateKharchaComment.mockReturnValue(new Promise((_, reject) => (refuse = reject)));
		act(() => view.current.writes.edit.mutate({ commentId, body: "The boat is at seven", mentions: [] }));
		await waitFor(() => expect(current(view.current.items)?.body).toBe("The boat is at seven"));
		const error = new AppError("FORBIDDEN", "Closed");
		await act(async () => refuse(error));
		await waitFor(() => expect(current(view.current.items)?.body).toBe(sampleKharchaComment.body));
		expect(refused).toHaveBeenCalledWith("The boat is at seven", error);
	});

	it("a delete leaves at once and is sent only when its Undo window ends", async () => {
		const { view } = await setup();
		act(() => view.current.writes.remove.mutate(commentId));
		await waitFor(() => expect(comments(view.current.items)).not.toContain(commentId));
		expect(toast).toHaveBeenCalled();
		expect(server.deleteKharchaComment).not.toHaveBeenCalled();
	});
});
