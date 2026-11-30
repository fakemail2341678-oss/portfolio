import { mutationOptions, queryOptions } from "@tanstack/react-query";
import { getChaalPreferences, importChaalPreferences, setChaalPreferences } from "@/functions/chaal/preferences";
import { chaalKeys } from "../keys";
import type { ChaalPreferences } from "./lib/preferences";

/** A session's saved preferences (null: none saved yet). The `_chaal` layout's loader reads it for a session. */
export const chaalPreferencesQueryOptions = () =>
	queryOptions({ queryKey: chaalKeys.preferences(), queryFn: () => getChaalPreferences() });

/**
 * The preferences' writes, run by the write engine (useCrudMutation, decision 0336) over
 * `chaalPreferenceRows`. Each sends every preference, so one sent again changes nothing more.
 */
export const chaalSettingsMutations = {
	setPreferences: () =>
		mutationOptions({
			mutationKey: [...chaalKeys.preferences(), "set"],
			mutationFn: (preferences: ChaalPreferences) => setChaalPreferences({ data: { preferences } }),
		}),
	/** This browser's preferences, once a session exists: the account's own win when it has them. */
	importPreferences: () =>
		mutationOptions({
			mutationKey: [...chaalKeys.preferences(), "import"],
			mutationFn: (preferences: ChaalPreferences) => importChaalPreferences({ data: { preferences } }),
		}),
};
