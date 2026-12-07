import { useQuery } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useRef, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { useCrudCollection, useLiveRows } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { errorMessage } from "@/components/errors/error-page";
import { useChaalStatus } from "@/features/chaal/shell/hooks/use-chaal-status";
import { useSession } from "@/hooks/use-session";
import { insertRows, updateRows } from "@/lib/crud/collection";
import { m } from "@/paraglide/messages";
import { chaalKeys } from "../../keys";
import { chaalPreferenceRows } from "../collection";
import { clearLocalPreferences, readLocalPreferences, subscribeLocal, writeLocalPreferences } from "../lib/local";
import { type ChaalPreferences, startingPreferences } from "../lib/preferences";
import { PREFERENCES_ROW, preferenceRowsOf, preferencesOfRow } from "../lib/rows";
import { chaalPreferencesQueryOptions, chaalSettingsMutations } from "../queries";

/** The server has no browser storage: it renders the session's preferences, else the defaults. */
const noLocal = () => null;

/** This browser's preferences (null on the server and during hydration, then the stored ones). */
const useLocalPreferences = () => useSyncExternalStore(subscribeLocal, readLocalPreferences, noLocal);

/**
 * A session's preferences with the changes being sent laid over them, worked out once by
 * Chaal's frame (decision 0336) and read by every board. Undefined outside the frame
 * (stories, tests), where the query is read as it is.
 */
export const PreferencesContext = createContext<ChaalPreferences | null | undefined>(undefined);

/**
 * The player's preferences (decision 0259). A session's are on the server (the layout's
 * loader read them, so the first paint is right); without a session they're this browser's,
 * read after hydration. `where` says which, for the settings page. A player who hasn't
 * chosen gets the admin's defaults (Task 79).
 */
export function useChaalPreferences() {
	const session = useSession();
	const signedIn = Boolean(session);
	const live = useContext(PreferencesContext);
	const { data: saved } = useQuery({ ...chaalPreferencesQueryOptions(), enabled: signedIn });
	const local = useLocalPreferences();
	const status = useChaalStatus();
	const account = live === undefined ? saved : live;
	const preferences = (signedIn ? (account ?? local) : local) ?? startingPreferences(status?.defaults);
	return { preferences, where: signedIn ? ("account" as const) : ("device" as const) };
}

/** The frame's half: the layout's read, with the collection's pending change over it. */
export function useLivePreferences(): ChaalPreferences | null | undefined {
	const session = useSession();
	// useQuery: the layout loaded it for a session; without one there is nothing to read.
	const { data } = useQuery({ ...chaalPreferencesQueryOptions(), enabled: Boolean(session) });
	const rows = useLiveRows(
		useCrudCollection(chaalPreferenceRows),
		data === undefined ? undefined : preferenceRowsOf(data),
	);
	if (!session || rows === undefined) return undefined;
	const [row] = rows;
	return row ? preferencesOfRow(row) : null;
}

/**
 * Changes some preferences: a session's at once on every board, through the write hook
 * (decision 0336), put back with a toast if the server refuses; without a session, this
 * browser's.
 */
export function useSaveChaalPreferences() {
	const { preferences, where } = useChaalPreferences();
	const rows = useCrudCollection(chaalPreferenceRows);
	const write = useCrudMutation(chaalSettingsMutations.setPreferences(), {
		invalidate: [chaalKeys.preferences()],
		optimistic: (next) => {
			if (rows.has(PREFERENCES_ROW)) updateRows(rows, [PREFERENCES_ROW], (row) => Object.assign(row, next));
			else insertRows(rows, [{ ...next, id: PREFERENCES_ROW }]);
		},
		onFailure: (error) => toast.error(m.chaal_settings_save_failed({ reason: errorMessage(error) })),
	});
	return (change: Partial<ChaalPreferences>, onSaved?: () => void) => {
		const next = { ...preferences, ...change };
		if (where === "account") write.mutate(next, { onSuccess: onSaved });
		else {
			writeLocalPreferences(next);
			onSaved?.();
		}
	};
}

/**
 * In the frame: when a session appears (sign-in, sign-up, a guest started to connect), this
 * browser's preferences go to it once, unless it already has its own, and the browser's copy
 * is forgotten. Through the write hook, waiting and quiet: kept for the next page when it fails.
 */
export function useImportLocalPreferences() {
	const session = useSession();
	const signedIn = Boolean(session);
	const { isSuccess } = useQuery({ ...chaalPreferencesQueryOptions(), enabled: signedIn });
	const local = useLocalPreferences();
	const running = useRef(false);
	const { mutate } = useCrudMutation(chaalSettingsMutations.importPreferences(), {
		invalidate: [chaalKeys.preferences()],
		onFailure: () => {},
	});
	useEffect(() => {
		if (!signedIn || !isSuccess || !local || running.current) return;
		running.current = true;
		mutate(local, {
			onSuccess: () => clearLocalPreferences(),
			onSettled: () => {
				running.current = false;
			},
		});
	}, [signedIn, isSuccess, local, mutate]);
}
