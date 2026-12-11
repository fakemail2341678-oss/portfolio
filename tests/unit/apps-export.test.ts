import { afterEach, describe, expect, it } from "vitest";
import { habitsCsvColumns } from "@/features/apps/habits/lib/export";
import { notesMarkdown } from "@/features/apps/notes/lib/export";
import type { NoteExport } from "@/features/apps/notes/types";
import { toCsv } from "@/lib/csv";
import { overwriteGetLocale } from "@/paraglide/runtime";

/** Notes' Markdown file and Habits' CSV columns (Task 55, decision 0481). */
const note = (patch: Partial<NoteExport> = {}): NoteExport => ({
	title: "Trek plan",
	tags: [],
	pinned: false,
	archived: false,
	updatedAt: "2026-12-11T06:00:00.000Z",
	markdown: "## Gear\n\nPack **boots**",
	images: [],
	...patch,
});

afterEach(() => overwriteGetLocale(() => "en"));

describe("notesMarkdown", () => {
	it("writes each note as a # section with its facts, body and images, a rule between notes", () => {
		const text = notesMarkdown([
			note({
				tags: ["trek", "a_b"],
				pinned: true,
				images: [{ url: "https://res.example.com/a.jpg", alt: { en: "Boots [old]", ne: "जुत्ता" } }],
			}),
			note({ title: "  ", archived: true, markdown: "" }),
		]);
		expect(text).toBe(
			[
				"# Trek plan",
				"*Tags: trek, a\\_b · Pinned · Updated Dec 11, 2026*",
				"## Gear\n\nPack **boots**",
				"![Boots \\[old\\]](https://res.example.com/a.jpg)",
				"---",
				"# Untitled note",
				"*Archived · Updated Dec 11, 2026*\n",
			].join("\n\n"),
		);
	});

	it("escapes a title Markdown would read and writes the reader's language", () => {
		overwriteGetLocale(() => "ne");
		const text = notesMarkdown([
			note({ title: "*draft*", images: [{ url: "https://res.example.com/a.jpg", alt: { en: "Boots", ne: "जुत्ता" } }] }),
		]);
		expect(text.split("\n\n")[0]).toBe("# \\*draft\\*");
		expect(text).toContain("![जुत्ता](https://res.example.com/a.jpg)");
		expect(text).toContain("मा अद्यावधिक");
	});

	it("is an empty line for no notes", () => {
		expect(notesMarkdown([])).toBe("\n");
	});
});

describe("habitsCsvColumns", () => {
	it("writes the day as written and the counts as numbers, headers in the reader's language", () => {
		const rows = [{ day: "2026-12-11" as const, habit: "=Water", count: 3, target: 8 }];
		expect(toCsv(rows, habitsCsvColumns())).toBe("Date,Habit,Check-ins,Check-ins a day\r\n2026-12-11,'=Water,3,8");
		overwriteGetLocale(() => "ne");
		expect(toCsv([], habitsCsvColumns())).toBe("मिति,बानी,चेक-इन,दिनको चेक-इन");
	});
});
