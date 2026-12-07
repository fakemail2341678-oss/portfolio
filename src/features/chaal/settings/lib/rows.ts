import { type ChaalPreferences, chaalPreferencesSchema } from "./preferences";

/** The one row's id: a player has one set of preferences. */
export const PREFERENCES_ROW = "preferences";

/** The preferences as their collection holds them: one row (decision 0336). */
export type PreferencesRow = ChaalPreferences & { id: string };

/** A cached answer (the preferences, or null before any are saved) as the collection's rows. */
export const preferenceRowsOf = (cached: unknown): PreferencesRow[] =>
	cached ? [{ ...(cached as ChaalPreferences), id: PREFERENCES_ROW }] : [];

/**
 * The preferences a row holds, and nothing else: not its id, nor the fields TanStack DB adds
 * to a row it hands out (`$synced`, `$origin`, …). The server takes exactly the preferences.
 */
export function preferencesOfRow(row: PreferencesRow): ChaalPreferences {
	const keys = Object.keys(chaalPreferencesSchema.shape) as Array<keyof ChaalPreferences>;
	return Object.fromEntries(keys.map((key) => [key, row[key]])) as ChaalPreferences;
}
