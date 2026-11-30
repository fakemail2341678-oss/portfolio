import { describe, expect, it } from "vitest";
import { choiceChip, defineFilters, eachChip, flagChip, rangeChip, rangeValue, textChip } from "@/lib/crud/filters";

/**
 * A list's filters as data (src/lib/crud/filters.ts, crud.md): one chip per applied filter, each
 * removable, and "Clear all" resetting every filter's keys and nothing else (Part 9 Task 123).
 */

type Search = {
	q: string;
	status: "all" | "draft" | "published";
	tags: string[];
	priceMin?: number;
	priceMax?: number;
	hasImage?: boolean;
	sort: string;
};

const filters = defineFilters<Search>([
	textChip("q", () => "Search"),
	choiceChip(
		"status",
		() => "Status",
		(status: "draft" | "published") => (status === "draft" ? "Draft" : undefined),
	),
	eachChip("tags", () => "Tags"),
	rangeChip(
		["priceMin", "priceMax"],
		() => "Price",
		(value: number | undefined) => value?.toString(),
	),
	flagChip("hasImage", (on) => (on ? "With image" : "Without image")),
]);

const none: Search = { q: "", status: "all", tags: [], sort: "-updated" };

describe("defineFilters", () => {
	it("shows no chip while nothing is applied", () => {
		expect(filters.applied(none).chips).toEqual([]);
	});

	it("shows one chip per applied filter, each removing only itself", () => {
		const { chips } = filters.applied({
			q: "momo",
			status: "draft",
			tags: ["food", "nepal"],
			priceMin: 100,
			priceMax: 500,
			hasImage: false,
			sort: "title",
		});
		expect(chips.map((chip) => chip.id)).toEqual(["q", "status", "tags:food", "tags:nepal", "priceMin", "hasImage"]);
		expect(chips.find((chip) => chip.id === "tags:food")?.remove).toEqual({ tags: ["nepal"] });
		expect(chips.find((chip) => chip.id === "priceMin")?.remove).toEqual({ priceMin: undefined, priceMax: undefined });
		expect(chips.find((chip) => chip.id === "hasImage")?.label).toBe("Without image");
		for (const chip of chips) expect(chip.label.length).toBeGreaterThan(0);
	});

	it("gives nothing for a choice its text doesn't name", () => {
		expect(filters.applied({ ...none, status: "published" }).chips).toEqual([]);
	});

	it("clears every filter's keys, and keeps the sort", () => {
		expect(filters.clearAll).toEqual({
			q: undefined,
			status: undefined,
			tags: undefined,
			priceMin: undefined,
			priceMax: undefined,
			hasImage: undefined,
		});
		expect(filters.applied(none).clearAll).toBe(filters.clearAll);
	});
});

describe("rangeValue", () => {
	it("says both ends, one end, or nothing", () => {
		const both = rangeValue("100", "500");
		expect(both).toContain("100");
		expect(both).toContain("500");
		expect(rangeValue("100", undefined)).toContain("100");
		expect(rangeValue(undefined, "500")).toContain("500");
		expect(rangeValue(undefined, undefined)).toBeUndefined();
		const from = filters.applied({ ...none, priceMin: 100 }).chips[0];
		expect(from?.remove).toEqual({ priceMin: undefined, priceMax: undefined });
	});
});
