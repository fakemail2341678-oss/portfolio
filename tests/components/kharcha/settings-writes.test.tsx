// @vitest-environment jsdom
import { DbProvider } from "@tanstack/react-db";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCrudCollection, useLiveRows, useRowMarks } from "@/components/crud/use-crud-collection";
import { groupMemberRows, groupRows } from "@/features/kharcha/groups/collection";
import { useGroupWrites, useMemberWrites } from "@/features/kharcha/groups/hooks/use-group-writes";
import { memberRow } from "@/features/kharcha/groups/lib/member-row";
import { todoRows } from "@/features/kharcha/home/collection";
import { todoRow } from "@/features/kharcha/home/lib/home-rows";
import { kharchaKeys } from "@/features/kharcha/keys";
import { recurringRows } from "@/features/kharcha/recurring/collection";
import { useRecurringWrites } from "@/features/kharcha/recurring/hooks/use-recurring-writes";
import type { UpdateGroupInput } from "@/features/kharcha/schema";
import { categoryRows, tagRows } from "@/features/kharcha/settings/collection";
import { useListWrites } from "@/features/kharcha/settings/hooks/use-list-writes";
import type { KharchaHome } from "@/features/kharcha/types";
import { writeMarks } from "@/lib/crud/write-marks";
import { AppError } from "@/lib/errors";
import { createDbClient } from "@/lib/tanstack-db";
import {
	sampleKharchaFriends,
	sampleKharchaGroupThread,
	sampleKharchaHome,
	sampleKharchaLists,
	sampleKharchaMe,
	sampleKharchaSession,
} from "../../../.storybook/mocks/kharcha";
import { sampleKharchaRecurring } from "../../../.storybook/mocks/kharcha-plan";

/**
 * Kharcha's group, Home and settings writes on the write engine (decision 0329): a group's
 * details show at once on its page and, refused, go back and reach the form; a friend added
 * shows at once marked "Saving", and a lost answer sends the same add again; a skip from Home
 * takes the to-do off and moves the next day as the server counts it, naming the day it skips;
 * a new order of the lists shows at once, and a delete leaves at once and waits for its Undo
 * window. The functions modules are replaced: they import server code only Start's compiler strips.
 */
const server = vi.hoisted(() => ({
	updateKharchaGroup: vi.fn<(options: { data: unknown }) => Promise<unknown>>(),
	addKharchaGroupMember: vi.fn<(options: { data: unknown }) => Promise<unknown>>(),
	skipKharchaRecurring: vi.fn<(options: { data: unknown }) => Promise<unknown>>(),
	reorderKharchaCategories: vi.fn<(options: { data: unknown }) => Promise<unknown>>(),
	deleteKharchaTag: vi.fn<(options: { data: unknown }) => Promise<unknown>>(),
}));
vi.mock("@/functions/kharcha/groups", () => ({
	updateKharchaGroup: server.updateKharchaGroup,
	addKharchaGroupMember: server.addKharchaGroupMember,
}));
vi.mock("@/functions/kharcha/recurring", () => ({ skipKharchaRecurring: server.skipKharchaRecurring }));
vi.mock("@/functions/kharcha/lists", () => ({
	reorderKharchaCategories: server.reorderKharchaCategories,
	deleteKharchaTag: server.deleteKharchaTag,
}));
vi.mock("@/functions/kharcha/budgets", () => ({}));
vi.mock("@/functions/kharcha/conversations", () => ({}));
vi.mock("@/functions/kharcha/expenses", () => ({}));
vi.mock("@/functions/kharcha/friends", () => ({}));
vi.mock("@/functions/kharcha/insights", () => ({}));
vi.mock("@/functions/kharcha/invites", () => ({}));
vi.mock("@/functions/kharcha/join", () => ({}));
vi.mock("@/functions/kharcha/me", () => ({}));
vi.mock("@/functions/kharcha/payments", () => ({}));
vi.mock("@/functions/kharcha/receipts", () => ({}));
vi.mock("@/functions/kharcha/settle", () => ({}));
vi.mock("@/functions/kharcha/spend", () => ({}));
vi.mock("@/functions/kharcha/threads", () => ({}));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn(), dismiss: vi.fn() }) }));

const USER = sampleKharchaSession.user.id;
const group = sampleKharchaGroupThread.group;
const [rent] = sampleKharchaRecurring;
if (!rent) throw new Error("the sample has no recurring expense");
const home: KharchaHome = { ...sampleKharchaHome, todos: [{ kind: "recurring", recurring: rent }] };

const setup = async () => {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { gcTime: Number.POSITIVE_INFINITY, retry: false } },
	});
	queryClient.setQueryData(kharchaKeys.me(USER), sampleKharchaMe);
	queryClient.setQueryData(kharchaKeys.groupThread(USER, group.id), sampleKharchaGroupThread);
	queryClient.setQueryData(kharchaKeys.home(USER), home);
	queryClient.setQueryData(kharchaKeys.recurring(USER), sampleKharchaRecurring);
	queryClient.setQueryData(kharchaKeys.lists(USER), sampleKharchaLists);
	const db = createDbClient(queryClient);
	await db.collection(groupRows(USER)).preload();
	await db.collection(groupMemberRows(USER, group.id)).preload();
	await db.collection(todoRows(USER)).preload();
	await db.collection(recurringRows(USER)).preload();
	await db.collection(categoryRows(USER)).preload();
	await db.collection(tagRows(USER)).preload();
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>
			<DbProvider client={db}>{children}</DbProvider>
		</QueryClientProvider>
	);
	return { wrapper };
};

const sent = (stub: (typeof server)[keyof typeof server], call = 0) =>
	(stub.mock.calls[call]?.[0] as { data: Record<string, unknown> } | undefined)?.data;

beforeEach(() => {
	for (const stub of Object.values(server)) stub.mockReset();
	vi.mocked(toast.error).mockClear();
	vi.mocked(toast).mockClear();
});
afterEach(() => writeMarks.setState(() => []));

describe("a group's own writes", () => {
	it("its details show on its page at once, at the version loaded; refused, they go back and reach the form", async () => {
		const { wrapper } = await setup();
		const refused = vi.fn<(error: Error, input: UpdateGroupInput) => void>();
		const view = renderHook(
			() => {
				const writes = useGroupWrites(USER, refused);
				const [shown] = useLiveRows(useCrudCollection(groupRows(USER)), [group]);
				return { writes, shown };
			},
			{ wrapper },
		).result;
		let refuse = (_error: unknown) => {};
		server.updateKharchaGroup.mockReturnValue(new Promise((_, reject) => (refuse = reject)));
		const input: UpdateGroupInput = {
			groupId: group.id,
			version: group.version,
			name: "Pokhara, again",
			kind: group.kind,
			currency: "NPR",
			color: group.color,
			icon: group.icon,
			startOn: group.startOn,
			endOn: group.endOn,
			defaultSplit: "shares",
			simplify: false,
		};
		act(() => view.current.writes.save.mutate(input));
		await waitFor(() => expect(view.current.shown?.name).toBe("Pokhara, again"));
		// Simplify stays the server's until it lands: the suggestions shown are worked out with it (P7, decision 0360).
		expect(view.current.shown?.settings).toEqual({
			defaultSplit: "shares",
			simplify: group.settings.simplify,
			payerOnly: group.settings.payerOnly,
		});
		expect(sent(server.updateKharchaGroup)?.version).toBe(group.version);
		const error = new AppError("FORBIDDEN", "Only its members");
		await act(async () => refuse(error));
		await waitFor(() => expect(view.current.shown?.name).toBe(group.name));
		expect(refused).toHaveBeenCalledWith(error, input);
		expect(toast.error).not.toHaveBeenCalled();
	});

	it("a friend added shows at once marked Saving, and a lost answer sends the same add again", async () => {
		const { wrapper } = await setup();
		const sita = sampleKharchaFriends.find((friend) => !group.members.some((m) => m.person.id === friend.person.id));
		if (!sita) throw new Error("every sample friend is in the group");
		const view = renderHook(
			() => {
				const writes = useMemberWrites(USER, group.id, sampleKharchaFriends);
				return {
					writes,
					members: useLiveRows(writes.members, group.members.map(memberRow)),
					markOf: useRowMarks(writes.members),
				};
			},
			{ wrapper },
		).result;
		server.addKharchaGroupMember
			.mockRejectedValueOnce(new TypeError("fetch failed"))
			.mockReturnValue(new Promise(() => {}));
		act(() => view.current.writes.add.mutate({ groupId: group.id, personId: sita.person.id }));
		await waitFor(() => expect(view.current.members.map((member) => member.id)).toContain(sita.person.id));
		const row = view.current.members.find((member) => member.id === sita.person.id);
		expect(row).toMatchObject({ person: sita.person, role: "member", leftAt: null });
		if (row) expect(view.current.markOf(row)?.state).toBe("saving");
		// The engine's first wait is a second; the same add goes again, and the row stays meanwhile.
		await waitFor(() => expect(server.addKharchaGroupMember).toHaveBeenCalledTimes(2), { timeout: 3000 });
		expect(sent(server.addKharchaGroupMember, 1)).toEqual(sent(server.addKharchaGroupMember, 0));
		expect(view.current.members.map((member) => member.id)).toContain(sita.person.id);
		expect(toast.error).not.toHaveBeenCalled();
	});
});

describe("a recurring expense skipped from Home", () => {
	it("leaves the to-dos at once, moves its next day as the server counts it, and names the day it skips", async () => {
		const { wrapper } = await setup();
		const view = renderHook(
			() => ({
				writes: useRecurringWrites(USER),
				todos: useLiveRows(useCrudCollection(todoRows(USER)), home.todos.map(todoRow)),
				recurring: useLiveRows(useCrudCollection(recurringRows(USER)), sampleKharchaRecurring),
			}),
			{ wrapper },
		).result;
		expect(view.current.todos).toHaveLength(1);
		server.skipKharchaRecurring.mockReturnValue(new Promise(() => {}));
		act(() => view.current.writes.skip.mutate({ recurringId: rent.id, nextOn: rent.nextOn }));
		await waitFor(() => expect(view.current.todos).toHaveLength(0));
		// Monthly from 1 September: the one after 1 December.
		expect(view.current.recurring.find((each) => each.id === rent.id)).toMatchObject({
			nextOn: "2027-01-01",
			ended: false,
		});
		expect(sent(server.skipKharchaRecurring)).toEqual({ recurringId: rent.id, nextOn: rent.nextOn });
	});
});

describe("the caller's lists in Settings", () => {
	it("a new order shows at once, numbered as the server numbers it", async () => {
		const { wrapper } = await setup();
		const view = renderHook(
			() => {
				const writes = useListWrites(USER);
				return { writes, categories: useLiveRows(writes.categories, sampleKharchaLists.categories) };
			},
			{ wrapper },
		).result;
		server.reorderKharchaCategories.mockReturnValue(new Promise(() => {}));
		const ids = sampleKharchaLists.categories.map((category) => category.id).reverse();
		act(() => view.current.writes.reorder.mutate({ list: "categories", ids }));
		await waitFor(() =>
			expect(
				[...view.current.categories].sort((a, b) => a.position - b.position).map((category) => category.id),
			).toEqual(ids),
		);
		expect(view.current.categories.map((category) => category.position).sort()).toEqual(ids.map((_, index) => index));
		expect(sent(server.reorderKharchaCategories)).toEqual({ ids });
	});

	it("a delete leaves at once and is sent only when its Undo window ends", async () => {
		const { wrapper } = await setup();
		const [tag] = sampleKharchaLists.tags;
		if (!tag) throw new Error("the sample has no tag");
		const view = renderHook(
			() => {
				const writes = useListWrites(USER);
				return { writes, tags: useLiveRows(writes.tags, sampleKharchaLists.tags) };
			},
			{ wrapper },
		).result;
		act(() => view.current.writes.remove.mutate({ list: "tags", id: tag.id, label: tag.name }));
		await waitFor(() => expect(view.current.tags.map((each) => each.id)).not.toContain(tag.id));
		expect(toast).toHaveBeenCalled();
		expect(server.deleteKharchaTag).not.toHaveBeenCalled();
	});
});
