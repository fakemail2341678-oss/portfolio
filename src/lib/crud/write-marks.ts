import { createStore } from "@tanstack/react-store";

/**
 * What a row shows while a write on it is out (docs/guides/state.md, "Writes", decision 0304):
 * light on purpose, because list pages read it without loading the write engine or TanStack DB.
 * The engine (./write.ts, through useCrudMutation) adds a write when its change shows and
 * removes it when the change is the server's or is gone.
 */

/** One write that changed rows of a collection, as the marks see it. */
export type MarkedWrite = {
	id: number;
	/** The rows it changed, as `markKey(collectionId, rowId)`. */
	rows: ReadonlyArray<string>;
	/** The rows it inserted (a create), a subset of `rows`. */
	created: ReadonlyArray<string>;
	/** "saving" until the server answers, including while it retries; "failed" after its last try. */
	state: "saving" | "failed";
	/** After the last try: send it again (the same ids and versions, so a repeat is safe). */
	retry?: () => void;
	/** After the last try: put the rows back as the server has them. */
	discard?: () => void;
};

/** A row's mark: what the DataTable shows on it (WriteMark) and what useLiveRows places. */
export type RowMark = {
	state: "saving" | "failed";
	/** A row this tab is creating: shown at the top of its list, its server-only values pending, until the refetch places it. */
	created: boolean;
	retry?: () => void;
	discard?: () => void;
};

/** The writes out now, in the order they started (the browser's; the server never writes here). */
export const writeMarks = createStore<ReadonlyArray<MarkedWrite>>([]);

/** A row's key in the marks: its collection's id and its own. */
export const markKey = (collectionId: string, rowId: string | number) => `${collectionId}/${String(rowId)}`;

/** The mark of one row: failed if any of its writes failed, else saving; nothing when no write is out on it. */
export function markOf(writes: ReadonlyArray<MarkedWrite>, key: string): RowMark | undefined {
	let mark: RowMark | undefined;
	for (const write of writes) {
		if (!write.rows.includes(key)) continue;
		const created = Boolean(mark?.created) || write.created.includes(key);
		if (write.state === "failed") return { state: "failed", created, retry: write.retry, discard: write.discard };
		mark = { state: "saving", created };
	}
	return mark;
}

/** The ids of the rows of `collectionId` being created now, newest first (where a list shows them). */
export function createdIds(writes: ReadonlyArray<MarkedWrite>, collectionId: string): string[] {
	const prefix = `${collectionId}/`;
	const ids: string[] = [];
	for (const write of [...writes].reverse()) {
		for (const key of write.created) {
			if (key.startsWith(prefix)) ids.push(key.slice(prefix.length));
		}
	}
	return ids;
}

let nextWriteId = 1;

/** Marks `rows` as being saved by a new write; the engine's handle to change or end the mark. */
export function markWrite(rows: ReadonlyArray<string>, created: ReadonlyArray<string>) {
	const id = nextWriteId++;
	writeMarks.setState((writes) => [...writes, { id, rows, created, state: "saving" }]);
	const change = (patch: Partial<MarkedWrite>) =>
		writeMarks.setState((writes) => writes.map((write) => (write.id === id ? { ...write, ...patch } : write)));
	return {
		saving: () => change({ state: "saving", retry: undefined, discard: undefined }),
		failed: (retry: () => void, discard: () => void) => change({ state: "failed", retry, discard }),
		done: () => writeMarks.setState((writes) => writes.filter((write) => write.id !== id)),
	};
}
