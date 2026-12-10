/**
 * Diagrams and a glossary in Sikai's lessons (decision 0467): two fenced blocks only Sikai's
 * lessons have, each checked against the repository on every build.
 *
 * A flow is a request's (or a save's) path as steps on lanes, each step naming the file that does
 * it, so a step whose file moved or went fails the build. The page draws it as a diagram (each
 * lane a rod, each step a hole on its lane) beside the steps as an ordered list, which is the text
 * a screen reader reads:
 *
 *     ```flow page-load
 *     A page load, from the address to the finished HTML.
 *     lanes: Browser | Server | Database
 *     Server | src/server.ts | The request opens its scope and reads the locale.
 *     Database | src/server/db/crud.ts | `listPage` counts, then reads one page of rows.
 *     ```
 *
 * A glossary lists terms, each with what it means and the lesson that teaches it, so a term whose
 * lesson was renamed or removed fails the build (the lesson's title is filled in once every lesson
 * is read, `resolveGlossaries`):
 *
 *     ```glossary
 *     `ensureQuery` | a-page-end-to-end | How a loader reads: the cached data, or the query, awaited.
 *     ```
 */
import type { Tree } from "../standard/tree.ts";
import { type Block, type Inline, parseInline } from "./markdown.ts";

/** One step of a flow: its lane (an index into the flow's lanes), the file that does it, what it does. */
export type FlowStep = { lane: number; file: string; text: Inline[] };

/** A flow (decision 0467): its id in the lesson, its caption, its lanes, its steps in order. */
export type FlowBlock = { kind: "flow"; id: string; caption: Inline[]; lanes: string[]; steps: FlowStep[] };

/** One term of a glossary: the term, what it means, the lesson that teaches it (its slug and title). */
export type GlossaryEntry = { term: Inline[]; text: Inline[]; lesson: string; title: string };

/** A glossary (decision 0467): its terms in the order written. */
export type GlossaryBlock = { kind: "glossary"; entries: GlossaryEntry[] };

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** More lanes than this don't fit beside the steps on a phone. */
export const MAX_LANES = 4;

/** The cells of a `a | b | c` line, trimmed. */
const cells = (line: string) => line.split(" | ").map((cell) => cell.trim());

/**
 * The flow of a ```` ```flow <id> ```` block, its files checked in `tree`. `ids` holds the flows'
 * ids already seen in the lesson. Throws on a block out of shape.
 */
export function parseFlow(tree: Tree, info: string, body: ReadonlyArray<string>, ids: Set<string>): FlowBlock {
	const id = info.trim();
	if (!ID.test(id)) throw new Error(`a flow needs an id of lowercase words joined by dashes, not "${id}"`);
	if (ids.has(id)) throw new Error(`two flows are named ${id}`);
	ids.add(id);
	const lines = body.map((line) => line.trim()).filter((line) => line !== "");
	const [caption, lanesLine, ...stepLines] = lines;
	if (!caption || caption.startsWith("lanes:")) throw new Error(`flow ${id}: the first line is its caption`);
	const lanesMatch = /^lanes:\s*(.+)$/.exec(lanesLine ?? "");
	if (!lanesMatch) throw new Error(`flow ${id}: the second line is "lanes: A | B"`);
	const lanes = cells(lanesMatch[1] ?? "");
	if (lanes.some((lane) => lane === "") || new Set(lanes).size !== lanes.length)
		throw new Error(`flow ${id}: lanes must be named, each once`);
	if (lanes.length > MAX_LANES) throw new Error(`flow ${id}: ${lanes.length} lanes, at most ${MAX_LANES}`);
	if (stepLines.length < 2) throw new Error(`flow ${id}: a flow has two steps or more`);
	const steps = stepLines.map((line): FlowStep => {
		const [lane = "", file = "", text = "", ...extra] = cells(line);
		if (extra.length > 0 || text === "") throw new Error(`flow ${id}: "${line}" is not "Lane | file | what it does"`);
		const index = lanes.indexOf(lane);
		if (index < 0) throw new Error(`flow ${id}: "${lane}" is not one of its lanes (${lanes.join(", ")})`);
		if (!tree.files.includes(file)) throw new Error(`flow ${id}: no file ${file}`);
		return { lane: index, file, text: parseInline(text) };
	});
	const unused = lanes.filter((_, index) => !steps.some((step) => step.lane === index));
	if (unused.length > 0) throw new Error(`flow ${id}: no step on ${unused.join(", ")}`);
	return { kind: "flow", id, caption: parseInline(caption), lanes, steps };
}

/** The glossary of a ```` ```glossary ```` block; its lessons are checked by `resolveGlossaries`. */
export function parseGlossary(info: string, body: ReadonlyArray<string>): GlossaryBlock {
	if (info.trim() !== "") throw new Error(`a glossary takes no name, not "${info.trim()}"`);
	const lines = body.map((line) => line.trim()).filter((line) => line !== "");
	if (lines.length === 0) throw new Error("a glossary with no term");
	const terms = new Set<string>();
	const entries = lines.map((line): GlossaryEntry => {
		const [term = "", lesson = "", text = "", ...extra] = cells(line);
		if (extra.length > 0 || term === "" || text === "" || !SLUG.test(lesson))
			throw new Error(`glossary: "${line}" is not "term | lesson-slug | what it means"`);
		if (terms.has(term)) throw new Error(`glossary: ${term} is listed twice`);
		terms.add(term);
		return { term: parseInline(term), text: parseInline(text), lesson, title: "" };
	});
	return { kind: "glossary", entries };
}

/**
 * Each glossary's lessons, checked once every lesson is read: a slug that is not a lesson of the
 * course fails the build, and each entry takes its lesson's title. `blocks` are changed in place.
 */
export function resolveGlossaries(blocks: ReadonlyArray<Block>, titles: ReadonlyMap<string, string>, where: string) {
	for (const block of blocks) {
		if (block.kind !== "glossary") continue;
		for (const entry of block.entries) {
			const title = titles.get(entry.lesson);
			if (title === undefined) throw new Error(`${where}: the glossary names ${entry.lesson}, which is not a lesson`);
			entry.title = title;
		}
	}
}
