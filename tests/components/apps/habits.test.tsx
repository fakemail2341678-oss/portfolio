// @vitest-environment jsdom
import { DbProvider } from "@tanstack/react-db";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { checkinRows, habitRows } from "@/features/apps/habits/collection";
import { habitsKeys } from "@/features/apps/habits/keys";
import { habitMutations } from "@/features/apps/habits/queries";
import type { HabitCheckin, HabitSummary, HabitsOverview } from "@/features/apps/habits/types";
import { deleteRows, insertRows, updateRows } from "@/lib/crud/collection";
import type { RetryPolicy } from "@/lib/crud/write";
import { writeMarks } from "@/lib/crud/write-marks";
import { AppError } from "@/lib/errors";
import { createDbClient } from "@/lib/tanstack-db";

/**
 * Habits' writes on the write hook (decision 0321), over the app's own collections and
 * mutation options with the server functions stubbed: the collections read the overview
 * and a habit's page, a refused check-in goes back, a lost answer is tried again and the
 * change stays, and a delete sent again after it landed ends as done.
 */

const server = vi.hoisted(() => ({
	setHabitCheckin: vi.fn<(options: { data: unknown }) => Promise<void>>(),
	createHabit: vi.fn<(options: { data: unknown }) => Promise<unknown>>(),
	updateHabit: vi.fn<(options: { data: unknown }) => Promise<void>>(),
	deleteHabit: vi.fn<(options: { data: unknown }) => Promise<void>>(),
}));
vi.mock("@/functions/apps/habits", () => ({
	...server,
	getHabit: vi.fn(),
	getHabitsOverview: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn(), dismiss: vi.fn() }) }));

const NOW: RetryPolicy = { attempts: 3, baseWait: 0, maxWait: 0 };
const USER = "alice";
const TODAY = "2026-11-24";

const read: HabitSummary = {
	id: "h1",
	name: "Read",
	color: "violet",
	days: 127,
	target: 2,
	archived: false,
	startedOn: TODAY,
	streak: 3,
	best: 5,
	rate: 0.5,
};
const checkin: HabitCheckin = { id: `h1:${TODAY}`, habitId: "h1", day: TODAY, count: 1 };

const setup = async () => {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { gcTime: Number.POSITIVE_INFINITY, retry: false } },
	});
	queryClient.setQueryData<HabitsOverview>(habitsKeys.overview(USER), {
		habits: [read],
		checkins: [checkin],
		today: TODAY,
	} as HabitsOverview);
	const db = createDbClient(queryClient);
	const habits = db.collection(habitRows(USER));
	const checkins = db.collection(checkinRows(USER));
	await Promise.all([habits.preload(), checkins.preload()]);
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>
			<DbProvider client={db}>{children}</DbProvider>
		</QueryClientProvider>
	);
	return { queryClient, habits, checkins, wrapper };
};

beforeEach(() => {
	for (const stub of Object.values(server)) stub.mockReset();
});
afterEach(() => writeMarks.setState(() => []));

describe("Habits' collections", () => {
	it("hold the overview's habits and check-ins, and a habit's page joins its habit", async () => {
		const { queryClient, habits, checkins } = await setup();
		expect(habits.get("h1")?.name).toBe("Read");
		expect(checkins.get(checkin.id)?.count).toBe(1);
		queryClient.setQueryData(habitsKeys.habit(USER, "h2"), {
			habit: { ...read, id: "h2", name: "Walk" },
			checkins: [{ day: TODAY, count: 1 }],
			today: TODAY,
		});
		await waitFor(() => expect(habits.get("h2")?.name).toBe("Walk"));
		// A habit's page keys its check-ins by day only: they stay out of the strip's collection.
		expect([...checkins.keys()]).toEqual([checkin.id]);
		// A check-in on the list refreshes every habit's page: its heatmap reads the check-ins too.
		await queryClient.invalidateQueries({ queryKey: habitsKeys.habits(USER) });
		expect(queryClient.getQueryState(habitsKeys.habit(USER, "h2"))?.isInvalidated).toBe(true);
	});
});

describe("Habits' writes", () => {
	const tapper = (
		checkins: Awaited<ReturnType<typeof setup>>["checkins"],
		wrapper: Awaited<ReturnType<typeof setup>>["wrapper"],
	) =>
		renderHook(
			() =>
				useCrudMutation(habitMutations.checkin(), {
					invalidate: [],
					retry: NOW,
					onFailure: () => {},
					optimistic: ({ day, count }) =>
						count === 0
							? deleteRows(checkins, [`h1:${day}`])
							: updateRows(checkins, [`h1:${day}`], (draft) => {
									draft.count = count;
								}),
				}),
			{ wrapper },
		).result;

	it("a refused check-in goes back at once", async () => {
		const { checkins, wrapper } = await setup();
		server.setHabitCheckin.mockRejectedValue(new AppError("NOT_FOUND", "Habit not found"));
		const result = tapper(checkins, wrapper);
		await act(() => result.current.mutateAsync({ habitId: "h1", day: TODAY, count: 2 }).catch(() => undefined));
		expect(server.setHabitCheckin).toHaveBeenCalledTimes(1);
		expect(checkins.get(checkin.id)?.count).toBe(1);
	});

	it("a check-in whose answer was lost is sent again, and the change stays", async () => {
		const { checkins, wrapper } = await setup();
		server.setHabitCheckin.mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValue(undefined);
		const result = tapper(checkins, wrapper);
		await act(() => result.current.mutateAsync({ habitId: "h1", day: TODAY, count: 2 }));
		expect(server.setHabitCheckin).toHaveBeenCalledTimes(2);
		expect(server.setHabitCheckin).toHaveBeenLastCalledWith({ data: { habitId: "h1", day: TODAY, count: 2 } });
	});

	it("a new habit shows at once and goes back when the server refuses it", async () => {
		const { habits, wrapper } = await setup();
		let seen: HabitSummary | undefined;
		server.createHabit.mockImplementation(async () => {
			seen = habits.get("h3");
			throw new AppError("CONFLICT", "Habits quota reached");
		});
		const result = renderHook(
			() =>
				useCrudMutation(habitMutations.create(), {
					invalidate: [],
					retry: NOW,
					onFailure: () => {},
					optimistic: (input) => insertRows(habits, [{ ...read, ...input, streak: 0, best: 0, rate: null }]),
				}),
			{ wrapper },
		).result;
		await act(() =>
			result.current
				.mutateAsync({ id: "h3", name: "Run", color: "green", days: 127, target: 1 })
				.catch(() => undefined),
		);
		expect(seen?.name).toBe("Run");
		expect(habits.get("h3")).toBeUndefined();
	});

	it("a delete sent again after it landed ends as done: the habit stays gone", async () => {
		const { queryClient, habits, wrapper } = await setup();
		// The first try lands but its answer is lost; the second finds nothing left to delete.
		server.deleteHabit
			.mockImplementationOnce(async () => {
				queryClient.setQueryData(habitsKeys.overview(USER), { habits: [], checkins: [], today: TODAY });
				throw new TypeError("Failed to fetch");
			})
			.mockRejectedValue(new AppError("NOT_FOUND", "Habit not found"));
		const result = renderHook(
			() =>
				useCrudMutation(habitMutations.delete(), {
					invalidate: [],
					retry: NOW,
					optimistic: (id) => deleteRows(habits, [id]),
				}),
			{ wrapper },
		).result;
		await act(() => result.current.mutateAsync("h1"));
		expect(server.deleteHabit).toHaveBeenCalledTimes(2);
		expect(habits.get("h1")).toBeUndefined();
	});
});
