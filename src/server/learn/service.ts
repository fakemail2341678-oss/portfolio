import "@tanstack/react-start/server-only";
import type {
	Learn,
	LearnEntry,
	LearnReference,
	LearnSearchResult,
	LearnSection,
	LearnSectionHit,
} from "@/features/learn/schema";
import { SEARCH_LIMIT } from "@/features/learn/schema";

/**
 * The Learn page's reads over the data `vite/learn-plugin.ts` builds from the source (decision 0316).
 * Loaded on first use, so a server that never serves /dev/learn never parses it.
 */
const load = async (): Promise<Learn> => (await import("virtual:learn")).default;

/** The path's sections, in order. */
export async function getPath(): Promise<LearnSection[]> {
	return (await load()).sections;
}

/** Every folder of the reference (with its count), and the exports of `area` (the first folder when ""). */
export async function getReference(area: string): Promise<LearnReference> {
	const { areas } = await load();
	const chosen = area ? areas.find((item) => item.id === area) : areas[0];
	return {
		areas: areas.map(({ id, folder, guide, entries }) => ({ id, folder, guide, count: entries.length })),
		area: chosen ?? null,
	};
}

/** The text of a section, for search: its prose, tables, lists and code. */
function sectionText(section: LearnSection): string {
	const runs = (inline: ReadonlyArray<{ text: string }>) => inline.map((run) => run.text).join("");
	return section.blocks
		.map((block) => {
			switch (block.kind) {
				case "heading":
					return block.text;
				case "paragraph":
				case "quote":
					return runs(block.text);
				case "list":
					return block.items.map(runs).join(" ");
				case "table":
					return [block.head, ...block.rows].map((row) => row.map(runs).join(" ")).join(" ");
				default:
					return block.code;
			}
		})
		.join(" ")
		.replace(/\s+/g, " ");
}

const SNIPPET_RADIUS = 80;

/** The text around the first word of the query found in `text`. */
function snippetOf(text: string, words: ReadonlyArray<string>): string {
	const lower = text.toLowerCase();
	const at = Math.max(0, Math.min(...words.map((word) => lower.indexOf(word)).filter((index) => index >= 0)));
	const start = Math.max(0, at - SNIPPET_RADIUS);
	const end = Math.min(text.length, at + SNIPPET_RADIUS);
	return `${start > 0 ? "…" : ""}${text.slice(start, end).trim()}${end < text.length ? "…" : ""}`;
}

/**
 * The path sections and exports that hold every word of `q` (case ignored). Exports whose name
 * matches come first, then by name; sections keep the path's order.
 */
export async function search(q: string): Promise<LearnSearchResult> {
	const { sections, areas } = await load();
	const words = q.toLowerCase().split(/\s+/).filter(Boolean);
	const holdsAll = (text: string) => {
		const lower = text.toLowerCase();
		return words.every((word) => lower.includes(word));
	};
	const sectionHits: LearnSectionHit[] = [];
	for (const section of sections) {
		const text = `${section.title} ${sectionText(section)}`;
		if (holdsAll(text)) sectionHits.push({ id: section.id, title: section.title, snippet: snippetOf(text, words) });
	}
	const entryText = (entry: LearnEntry) =>
		[
			entry.name,
			entry.file,
			entry.signature,
			...entry.doc.map((part) => (part.kind === "text" ? part.text : part.code)),
		].join(" ");
	const nameScore = (entry: LearnEntry) => (holdsAll(entry.name) ? 0 : 1);
	const entries = areas
		.flatMap((area) => area.entries)
		.filter((entry) => holdsAll(entryText(entry)))
		.sort((a, b) => nameScore(a) - nameScore(b) || a.name.localeCompare(b.name));
	return {
		sections: sectionHits.slice(0, SEARCH_LIMIT),
		entries: entries.slice(0, SEARCH_LIMIT),
		totalSections: sectionHits.length,
		totalEntries: entries.length,
	};
}
