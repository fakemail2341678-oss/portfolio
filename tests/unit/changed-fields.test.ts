import { describe, expect, it } from "vitest";
import { changedFields } from "@/lib/changed-fields";

describe("changedFields", () => {
	it("lists the fields whose value changed, from before to after", () => {
		const before = { title: "Old", amount: 100, done: false, note: null };
		expect(changedFields(before, { title: "New", amount: 100, done: true })).toEqual([
			{ field: "title", from: "Old", to: "New" },
			{ field: "done", from: false, to: true },
		]);
	});

	it("skips what after leaves undefined and treats a missing before as null", () => {
		expect(changedFields({ a: 1 }, { a: undefined, b: "x", c: null })).toEqual([{ field: "b", from: null, to: "x" }]);
	});

	it("compares lists and objects by value", () => {
		const before = { labels: ["a", "b"], fields: { size: "M" } };
		expect(changedFields(before, { labels: ["a", "b"], fields: { size: "M" } })).toEqual([]);
		expect(changedFields(before, { labels: ["a"] })).toEqual([{ field: "labels", from: ["a", "b"], to: ["a"] }]);
	});
});
