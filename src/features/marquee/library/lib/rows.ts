import type {
	ContinueItem,
	ContinueRailData,
	HistoryData,
	HistoryEntry,
	LibraryMedia,
	SavedState,
	TitleProgressData,
} from "../types";

/**
 * The library's answers as the rows of its collections (../collection.ts, decision 0333),
 * and back. Each answer row becomes one object, kept for its identity, so the collection
 * sees only what changed.
 */

/** What the profile saved, one row per entry: `watchlist|movie:550`, `people|31`. */
export type SavedRow = { id: string };
export type SavedKind = keyof SavedState;

const SAVED_KINDS: ReadonlyArray<SavedKind> = ["watchlist", "favourite", "people", "likes", "dislikes"];

/** Nothing saved: no session, or the read isn't in. */
export const NOTHING_SAVED: SavedState = { watchlist: [], favourite: [], people: [], likes: [], dislikes: [] };

/** A saved entry's row id: its list and its key (a title's `movie:550`, a person's id). */
export const savedId = (kind: SavedKind, key: string | number) => `${kind}|${key}`;

/** A title's key in the saved lists. */
export const titleKey = (ref: { media: LibraryMedia; id: number }) => `${ref.media}:${ref.id}`;

// One object per row id, so an unchanged entry keeps its identity between answers (the collection's `!==`).
const savedMade = new Map<string, SavedRow>();
const savedRow = (id: string): SavedRow => {
	// The server renders once and keeps nothing: only a browser's collection compares rows.
	if (typeof window === "undefined") return { id };
	let row = savedMade.get(id);
	if (!row) {
		row = { id };
		savedMade.set(id, row);
	}
	return row;
};

/** The rows of a saved answer, in its order (newest first in each list). */
export function savedRowsOf(state: SavedState | undefined): ReadonlyArray<SavedRow> {
	if (!state) return [];
	return SAVED_KINDS.flatMap((kind) =>
		(state[kind] as ReadonlyArray<string | number>).map((key) => savedRow(savedId(kind, key))),
	);
}

/** The saved lists again, from rows (what the buttons read). */
export function savedStateOf(rows: ReadonlyArray<SavedRow>): SavedState {
	const state: SavedState = { watchlist: [], favourite: [], people: [], likes: [], dislikes: [] };
	for (const { id } of rows) {
		const at = id.indexOf("|");
		const kind = id.slice(0, at);
		const key = id.slice(at + 1);
		if (kind === "people") state.people.push(Number(key));
		else if (kind === "watchlist" || kind === "favourite" || kind === "likes" || kind === "dislikes") {
			state[kind].push(key);
		}
	}
	return state;
}

/** A Continue watching card as a row: TMDB's `id` is the card's number, so the row's is its key. */
export type ContinueRow = { id: string; item: ContinueItem };

const continueMade = new WeakMap<ContinueItem, ContinueRow>();
/** The cards of a Continue answer as rows. */
export function continueRowsOf(data: ContinueRailData | undefined): ReadonlyArray<ContinueRow> {
	return (data?.items ?? []).map((item) => {
		let row = continueMade.get(item);
		if (!row) {
			row = { id: titleKey(item), item };
			continueMade.set(item, row);
		}
		return row;
	});
}

/** A title's progress as one row (`id` "progress"): its action, its bar and its episodes' marks. */
export type ProgressRow = { id: "progress"; progress: TitleProgressData };

const progressMade = new WeakMap<TitleProgressData, ProgressRow>();
/** A progress answer as its one row. */
export function progressRowsOf(data: TitleProgressData | undefined): ReadonlyArray<ProgressRow> {
	if (!data) return [];
	let row = progressMade.get(data);
	if (!row) {
		row = { id: "progress", progress: data };
		progressMade.set(data, row);
	}
	return [row];
}

/** A History entry as a row: its day and its title (a title shows once a day). */
export type HistoryRow = { id: string; day: string; entry: HistoryEntry };

/** A History entry's row id. */
export const historyId = (day: string, entry: Pick<HistoryEntry, "media" | "id">) => `${day}|${titleKey(entry)}`;

const historyMade = new WeakMap<HistoryEntry, HistoryRow>();
/** A History page's entries as rows, by day in its order. */
export function historyRowsOf(data: HistoryData | undefined): ReadonlyArray<HistoryRow> {
	return (data?.days ?? []).flatMap((day) =>
		day.entries.map((entry) => {
			let row = historyMade.get(entry);
			if (!row) {
				row = { id: historyId(day.day, entry), day: day.day, entry };
				historyMade.set(entry, row);
			}
			return row;
		}),
	);
}

/** History's days again, from the rows left (a day whose entries all went is left out). */
export function historyDaysOf(rows: ReadonlyArray<HistoryRow>): HistoryData["days"] {
	const days: HistoryData["days"] = [];
	for (const row of rows) {
		const last = days.at(-1);
		if (last?.day === row.day) last.entries.push(row.entry);
		else days.push({ day: row.day, entries: [row.entry] });
	}
	return days;
}
