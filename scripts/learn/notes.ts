/**
 * Line notes for a Learn course's code (decision 0447). A notes file in `<course>/notes/` says
 * what a region's lines do, keyed by the region and an anchor, never by a line number, so a note
 * moves with its code. CodeTour's `pattern` idea:
 *
 *     ## src/features/test-crud/schema.ts#input
 *     <!-- lines: all -->
 *
 *     ### `export const testCrudInputSchema`
 *     What these lines do.
 *
 *     ### /title: required/ to `images:`
 *     A pattern, and where the note ends.
 *
 * A `##` heading names a region as a lesson's `<!-- code: … -->` line does. A `###` heading is the
 * anchor: a text in backticks the line holds, or a /pattern/ it matches, and optionally ` to ` a
 * second anchor, the note's last line. Without one, a note runs to the next blank line or the
 * next note. `<!-- lines: all -->` says every line of the region has its note, except a line with no
 * letter or digit (a doc comment's opening and closing lines, a closing `});`): it says nothing to
 * explain, and a doc comment's opening line could not be anchored, since every one is the same.
 *
 * Drift fails the build of the data (and `tests/unit/learn.test.ts`): an anchor that matches no
 * line or several, notes that overlap, a line of a `lines: all` region without a note, and notes
 * for a region no lesson shows.
 */
import type { Tree } from "../standard/tree.ts";
import type { Block } from "./markdown.ts";

/** The folder of a course's notes files (`docs/manual/notes`, `docs/course/notes`). */
export const notesDir = (dir: string) => `${dir}/notes`;

/** An anchor as written (`text` or /pattern/) and the test of a line. A quiz's answer is one too (`./quiz.ts`). */
export type Anchor = { source: string; test: (line: string) => boolean };

/** One note as written: its anchor, its optional end, and its text. */
type WrittenNote = { anchor: Anchor; to?: Anchor; blocks: Block[] };

/** The notes of one region, as written in a notes file. */
export type RegionNotes = { file: string; target: string; all: boolean; notes: WrittenNote[] };

/** A note placed on its lines: `from` (included) to `to` (left out), counted in the region from 0. */
export type Note = { from: number; to: number; blocks: Block[] };

/** A line that says something: one with a letter or a digit (a `lines: all` region notes these, a quiz picks among them). */
export const WORDY = /[\p{L}\p{N}]/u;

const PART = String.raw`(\`[^\`]+\`|/(?:\\/|[^/])+/)`;
const ANCHOR = new RegExp(`^${PART}(?:\\s+to\\s+${PART})?$`);
const ONE_ANCHOR = new RegExp(`^${PART}$`);

function anchor(source: string): Anchor {
	if (source.startsWith("`")) {
		const text = source.slice(1, -1);
		return { source, test: (line) => line.includes(text) };
	}
	const pattern = new RegExp(source.slice(1, -1));
	return { source, test: (line) => pattern.test(line) };
}

/** One anchor as a note's is written (`text` or /pattern/, no ` to `), or undefined when it is neither. */
export function parseAnchor(source: string): Anchor | undefined {
	return ONE_ANCHOR.test(source) ? anchor(source) : undefined;
}

/** The lines (counted from 0) an anchor matches. */
export const matchingLines = (anchor: Anchor, lines: ReadonlyArray<string>, from = 0): number[] => {
	const found: number[] = [];
	for (let index = from; index < lines.length; index++) if (anchor.test(lines[index] ?? "")) found.push(index);
	return found;
};

/**
 * Every notes file's regions, by target (`<file>#<marker>`, or `<file>` for a whole file).
 * `parse` reads a note's text into blocks. Throws when a file breaks the format.
 */
export function readNotes(
	tree: Tree,
	parse: (text: string, where: string) => Block[],
	folder: string,
): Map<string, RegionNotes> {
	const regions = new Map<string, RegionNotes>();
	const files = tree.files.filter((file) => file.startsWith(`${folder}/`) && file.endsWith(".md"));
	for (const file of files) {
		const lines = tree.read(file).replace(/\r\n/g, "\n").split("\n");
		let region: RegionNotes | undefined;
		let note: { anchor: Anchor; to?: Anchor; text: string[]; heading: string } | undefined;
		const close = () => {
			if (!(region && note)) return;
			const where = `${file}: ${region.target} ${note.heading}`;
			const blocks = parse(note.text.join("\n"), where);
			if (blocks.length === 0) throw new Error(`${where}: a note without text`);
			region.notes.push({ anchor: note.anchor, to: note.to, blocks });
			note = undefined;
		};
		for (const line of lines) {
			const regionHeading = /^## (\S+)\s*$/.exec(line);
			const noteHeading = /^### (.+?)\s*$/.exec(line);
			if (regionHeading) {
				close();
				const target = regionHeading[1] ?? "";
				if (regions.has(target)) throw new Error(`${file}: ${target} has notes in two places`);
				region = { file, target, all: false, notes: [] };
				regions.set(target, region);
			} else if (noteHeading) {
				close();
				if (!region) throw new Error(`${file}: a note before any ## region`);
				const heading = noteHeading[1] ?? "";
				const parts = ANCHOR.exec(heading);
				if (!parts) throw new Error(`${file}: ${region.target}: "${heading}" is not \`text\` or /pattern/`);
				note = { heading, anchor: anchor(parts[1] ?? ""), to: parts[2] ? anchor(parts[2]) : undefined, text: [] };
			} else if (note) {
				note.text.push(line);
			} else if (region) {
				if (/^<!--\s*lines:\s*all\s*-->$/.test(line.trim())) region.all = true;
				else if (line.trim()) throw new Error(`${file}: ${region.target}: text before the first ### note`);
			}
		}
		close();
	}
	return regions;
}

/**
 * The region's notes placed on its lines (`lines` is the code as the page shows it, `start` the
 * file's line number of its first line, for the messages). Throws on drift.
 */
export function placeNotes(region: RegionNotes, lines: ReadonlyArray<string>, start: number): Note[] {
	const where = `${region.file}: ${region.target}`;
	const lineNumbers = (indexes: number[]) => indexes.map((index) => index + start).join(", ");
	const find = (anchor: Anchor, from = 0) => matchingLines(anchor, lines, from);
	const placed = region.notes.map((note) => {
		const found = find(note.anchor);
		if (found.length !== 1)
			throw new Error(
				found.length === 0
					? `${where}: ${note.anchor.source} matches no line`
					: `${where}: ${note.anchor.source} matches lines ${lineNumbers(found)}; make it match one`,
			);
		return { note, from: found[0] ?? 0 };
	});
	placed.sort((a, b) => a.from - b.from);
	const notes: Note[] = [];
	for (const [index, { note, from }] of placed.entries()) {
		const next = placed[index + 1]?.from ?? lines.length;
		if (next === from) throw new Error(`${where}: two notes on line ${from + start}`);
		let to: number;
		if (note.to) {
			const end = find(note.to, from + 1)[0];
			if (end === undefined) throw new Error(`${where}: ${note.to.source} matches no line after ${note.anchor.source}`);
			to = end + 1;
			if (to > next) throw new Error(`${where}: ${note.anchor.source} runs into the next note (line ${next + start})`);
		} else {
			to = from + 1;
			while (to < next && (lines[to] ?? "").trim() !== "") to++;
		}
		notes.push({ from, to, blocks: note.blocks });
	}
	if (region.all) {
		const covered = new Set(
			notes.flatMap((note) => Array.from({ length: note.to - note.from }, (_, i) => note.from + i)),
		);
		const bare = lines.flatMap((line, index) => (WORDY.test(line) && !covered.has(index) ? [index] : []));
		if (bare.length > 0) throw new Error(`${where}: lines ${lineNumbers(bare)} have no note (lines: all)`);
	}
	return notes;
}
