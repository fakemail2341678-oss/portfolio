import { collectionPer, crudCollection } from "@/lib/crud/collection";
import { habitsKeys } from "./keys";
import type { HabitCheckin, HabitSummary } from "./types";

/**
 * Habits' rows as TanStack DB collections over the user's cached reads (decisions 0193,
 * 0321), for the write hook (useCrudMutation): a new habit, an edit, archiving, a delete
 * and a check-in show at once, marked "saving", go back if the server refuses, and are
 * tried again after a lost answer. Both follow the Query cache the loaders filled, so the
 * first rows are the server-rendered ones; after a write the overview is read again,
 * which brings each habit's new streak and rate.
 */

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/** The habits in a cached answer: the overview's list, or the one habit of a habit's page. */
const habitsIn = (cached: unknown): ReadonlyArray<HabitSummary> => {
	if (!isObject(cached)) return [];
	if (Array.isArray(cached.habits)) return cached.habits as HabitSummary[];
	return isObject(cached.habit) ? [cached.habit as HabitSummary] : [];
};

/** The check-ins of the overview (a habit's page has its own, keyed by day only). */
const checkinsIn = (cached: unknown): ReadonlyArray<HabitCheckin> =>
	isObject(cached) && Array.isArray(cached.habits) && Array.isArray(cached.checkins)
		? (cached.checkins as HabitCheckin[])
		: [];

/** One user's habits, on the list and on each habit's page. */
export const habitRows = collectionPer((userId) =>
	crudCollection<HabitSummary>(`habits:${userId}`, habitsKeys.user(userId), habitsIn),
);

/** One user's check-ins of the strip's days (`id` is `${habitId}:${day}`; no row is zero). */
export const checkinRows = collectionPer((userId) =>
	crudCollection<HabitCheckin>(`habits:checkins:${userId}`, habitsKeys.overview(userId), checkinsIn),
);
