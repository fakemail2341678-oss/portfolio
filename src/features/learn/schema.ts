import { z } from "zod";

/**
 * The Learn page's data (`/dev/learn`), as `scripts/learn/` builds it from the source (decision 0316).
 * The types mirror the generator's; `tests/server/learn.test.ts` checks the two agree.
 */

/** A run of inline text: plain, `code`, **strong** or a link. */
export type LearnInline =
	| { kind: "text"; text: string }
	| { kind: "code"; text: string }
	| { kind: "strong"; text: string }
	| { kind: "link"; text: string; href: string };

/** A block of the path. `source` on code names the file and marker it was taken from. */
export type LearnBlock =
	| { kind: "heading"; level: number; id: string; text: string }
	| { kind: "paragraph"; text: LearnInline[] }
	| { kind: "list"; ordered: boolean; items: LearnInline[][] }
	| { kind: "table"; head: LearnInline[][]; rows: LearnInline[][][] }
	| { kind: "quote"; text: LearnInline[] }
	| { kind: "code"; lang: string; code: string; source?: string };

/** One step of the path, anchored at `#<id>`. */
export type LearnSection = { id: string; title: string; blocks: LearnBlock[] };

/** A doc comment's parts: prose and code examples. */
export type LearnDocPart = { kind: "text"; text: string } | { kind: "code"; code: string };

/** What kind of thing an export is. */
export type LearnEntryKind = "component" | "hook" | "function" | "class" | "constant" | "type";

/** One export of the reference, anchored at `#<id>`. */
export type LearnEntry = {
	id: string;
	name: string;
	kind: LearnEntryKind;
	file: string;
	line: number;
	from: string;
	signature: string;
	doc: LearnDocPart[];
	guide: string;
	examples: string[];
	usedBy: number;
	use?: { file: string; line: number; code: string };
};

/** A folder of the reference with its exports. */
export type LearnArea = { id: string; folder: string; guide: string; entries: LearnEntry[] };

/** Everything the generator builds. */
export type Learn = { sections: LearnSection[]; areas: LearnArea[] };

/**
 * A route, as the devtools' "This page" shows it (decision 0317): its file, the feature folders it
 * imports, what its loader reads, what its `beforeLoad` checks, the permissions it asks for, its guide.
 */
export type LearnRoutePage = {
	id: string;
	file: string;
	features: string[];
	queries: string[];
	guards: string[];
	permissions: string[];
	guide: string;
};

/** A folder of the reference without its exports, for the reference's rail. */
export type LearnAreaSummary = { id: string; folder: string; guide: string; count: number };

/** The reference page: every folder, and the chosen folder's exports. */
export type LearnReference = { areas: LearnAreaSummary[]; area: LearnArea | null };

/** A path section that matched a search, with the text around the match. */
export type LearnSectionHit = { id: string; title: string; snippet: string };

/** A search's results: path sections and exports, at most SEARCH_LIMIT of each, and the totals. */
export type LearnSearchResult = {
	sections: LearnSectionHit[];
	entries: LearnEntry[];
	totalSections: number;
	totalEntries: number;
};

/** The most results of each kind a search shows. */
export const SEARCH_LIMIT = 50;

/** getLearnReference's input: a folder's anchor, or "" for the first folder. */
export const learnReferenceInputSchema = z.strictObject({ area: z.string().max(120) });

/** searchLearn's input: the words to look for. */
export const learnSearchInputSchema = z.strictObject({ q: z.string().trim().min(1).max(120) });
