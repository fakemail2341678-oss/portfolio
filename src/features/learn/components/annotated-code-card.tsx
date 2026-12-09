import type { ReactNode } from "react";
import { CopyButton } from "@/components/data-display/copy-button";
import { m } from "@/paraglide/messages";
import type { LearnNote, LearnToken } from "../schema";
import { CodeLines } from "./code-card";

/** A run of lines: a note's (its index in `notes`), or lines between notes (null). */
type Run = { from: number; to: number; note: number | null };

/** The code's lines cut into runs at the notes' edges, in order. */
function runsOf(count: number, notes: ReadonlyArray<LearnNote>): Run[] {
	const runs: Run[] = [];
	let at = 0;
	for (const [index, note] of notes.entries()) {
		if (note.from > at) runs.push({ from: at, to: note.from, note: null });
		runs.push({ from: note.from, to: note.to, note: index });
		at = note.to;
	}
	if (at < count) runs.push({ from: at, to: count, note: null });
	return runs;
}

/**
 * Code with its line notes (decision 0447): each note's lines beside its text on wide screens, its
 * text under them on narrow ones, lines between notes on their own. Long lines wrap, so no run
 * scrolls on its own. Server-rendered and static: no script runs for it.
 */
export function AnnotatedCodeCard({
	code,
	lines,
	source,
	start,
	notes,
	children,
}: {
	code: string;
	lines?: ReadonlyArray<ReadonlyArray<LearnToken>>;
	source: string;
	start?: number;
	notes: ReadonlyArray<LearnNote>;
	/** Each note's text, rendered, in the order of `notes`. */
	children: ReadonlyArray<ReactNode>;
}) {
	const runs = runsOf(lines?.length ?? code.split("\n").length, notes);
	return (
		<figure className="min-w-0 overflow-hidden rounded-lg border">
			<figcaption className="flex items-center justify-between gap-2 border-b bg-muted/40 px-3 py-1 text-caption text-muted-foreground">
				<span className="truncate font-mono">{source}</span>
				<CopyButton value={code} label={m.learn_copy_code()} />
			</figcaption>
			<div className="divide-y">
				{runs.map((run) => (
					<div key={run.from} className="grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
						<pre className="bg-muted/40 p-3 font-mono text-caption leading-relaxed">
							<CodeLines code={code} lines={lines} start={start} from={run.from} to={run.to} wrap />
						</pre>
						{run.note === null ? (
							<div aria-hidden className="hidden bg-muted/40 lg:block" />
						) : (
							<div className="flex flex-col gap-2 border-t p-3 text-body lg:border-s lg:border-t-0">
								{children[run.note]}
							</div>
						)}
					</div>
				))}
			</div>
		</figure>
	);
}
