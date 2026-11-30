import { useQuery } from "@tanstack/react-query";
import { createContext, useContext } from "react";
import { useCrudCollection, useLiveRows } from "@/components/crud/use-crud-collection";
import { useSession } from "@/hooks/use-session";
import { marqueeSavedRows } from "../collection";
import { NOTHING_SAVED, savedRowsOf, savedStateOf } from "../lib/rows";
import { marqueeSavedQueryOptions } from "../queries";
import type { SavedState } from "../types";

/**
 * What the profile saved, as every My List, ♥ and Like button reads it (decision 0240):
 * the frame works it out once (`useLiveSaved`) and hands it down, so a page of posters
 * doesn't each read the whole collection (decision 0333).
 */
export const SavedContext = createContext<SavedState>(NOTHING_SAVED);

/** What the profile saved, with the changes being sent laid over it. Nothing without a session. */
export function useSaved(): SavedState {
	return useContext(SavedContext);
}

/** The frame's half: the layout's read, with the collection's pending changes over it. */
export function useLiveSaved(): SavedState {
	const session = useSession();
	// useQuery: the layout loaded it for a session; without one there is nothing to read.
	const { data } = useQuery({ ...marqueeSavedQueryOptions(), enabled: Boolean(session) });
	const rows = useLiveRows(useCrudCollection(marqueeSavedRows), data ? savedRowsOf(data) : undefined);
	return session && rows ? savedStateOf(rows) : NOTHING_SAVED;
}
