import { mutationOptions, queryOptions } from "@tanstack/react-query";
import {
	createHabit,
	deleteHabit,
	getHabit,
	getHabitsOverview,
	setHabitCheckin,
	updateHabit,
} from "@/functions/apps/habits";
import { deletedAlready } from "@/lib/crud/write-endings";
import { habitsKeys } from "./keys";
import type { CheckinInput, CreateHabitInput, UpdateHabitInput } from "./schema";

export const habitsOverviewQueryOptions = (userId: string) =>
	queryOptions({ queryKey: habitsKeys.overview(userId), queryFn: () => getHabitsOverview() });

export const habitQueryOptions = (userId: string, id: string) =>
	queryOptions({ queryKey: habitsKeys.habit(userId, id), queryFn: () => getHabit({ data: { id } }) });

/**
 * Habits' writes, run by useCrudMutation over the collections of ./collection.ts (decision
 * 0321). Each is safe to send again: a new habit brings its id, an edit sets fields, a
 * check-in sets the day's count, and a delete whose habit is gone has done its job.
 */
export const habitMutations = {
	create: () =>
		mutationOptions({
			mutationKey: [...habitsKeys.all, "create"],
			mutationFn: (input: CreateHabitInput) => createHabit({ data: input }),
		}),
	update: () =>
		mutationOptions({
			mutationKey: [...habitsKeys.all, "update"],
			mutationFn: (input: UpdateHabitInput) => updateHabit({ data: input }),
		}),
	delete: () =>
		mutationOptions({
			mutationKey: [...habitsKeys.all, "delete"],
			mutationFn: (id: string) => deleteHabit({ data: { id } }).catch(deletedAlready),
		}),
	/** A day's count for a habit; 0 removes the check-in. */
	checkin: () =>
		mutationOptions({
			mutationKey: [...habitsKeys.all, "checkin"],
			mutationFn: (input: CheckinInput) => setHabitCheckin({ data: input }),
		}),
};
