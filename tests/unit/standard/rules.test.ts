import { describe, expect, it } from "vitest";
import { RULES } from "../../../scripts/standard/rules";
import { FILE_SIZE_LIMIT, OVERSIZED_FILES } from "../../../scripts/standard/sizes";
import { memoryTree } from "../../../scripts/standard/tree";
import { CONFORMING_FIXTURE, EXPECTED, FIXTURE } from "./fixture";

// learn:start rules
/** Deviations counted by key, as fixture.ts's EXPECTED writes them. */
const countsOf = (deviations: ReadonlyArray<{ key: string }>) => {
	const counts = new Map<string, number>();
	for (const { key } of deviations) counts.set(key, (counts.get(key) ?? 0) + 1);
	return counts;
};

/** The standard's rules, tested on a tree that holds one of each deviation (fixture.ts). */
describe("the standard's rules", () => {
	const tree = memoryTree(FIXTURE);

	it.each(RULES.map((rule) => [rule.id, rule] as const))("%s finds its deviations, and only those", (id, rule) => {
		expect(Object.fromEntries(countsOf(rule.check(tree)))).toEqual(EXPECTED[id] ?? {});
	});

	it("every rule has a deviation in the fixture", () => {
		expect(Object.keys(EXPECTED).sort()).toEqual(RULES.map((rule) => rule.id).sort());
	});

	it("a feature in the standard's shape has no deviation", () => {
		const clean = memoryTree(CONFORMING_FIXTURE);
		const found = RULES.flatMap((rule) => rule.check(clean).map((deviation) => `${rule.id}: ${deviation.key}`));
		expect(found).toEqual([]);
	});

	it("every deviation says what to do", () => {
		for (const rule of RULES) {
			for (const deviation of rule.check(tree)) expect(deviation.message.length).toBeGreaterThan(10);
		}
	});

	it("rule ids are unique", () => {
		expect(new Set(RULES.map((rule) => rule.id)).size).toBe(RULES.length);
	});
});
// learn:end rules

/** The file-size rule's list (scripts/standard/sizes.ts, decision 0439): a listed file keeps to its length, and the list only shrinks. */
describe("the file-size list", () => {
	const rule = RULES.find((each) => each.id === "file-size");
	const [file, length] = Object.entries(OVERSIZED_FILES).find(([path]) => path.startsWith("src/")) ?? ["", 0];
	/** A file of `count` lines, the first one `first` when given. */
	const lines = (count: number, first?: string) =>
		`${first === undefined ? "" : `${first}\n`}${"// a line\n".repeat(count - (first === undefined ? 0 : 1))}`;
	const messages = (contents: Record<string, string>) =>
		(rule?.check(memoryTree(contents)) ?? []).map((deviation) => `${deviation.key}: ${deviation.message}`);

	it("holds a listed file to its length", () => {
		expect(messages({ [file]: lines(length) })).toEqual([]);
		expect(messages({ [file]: lines(length + 1) })).toEqual([expect.stringContaining(`over its ${length}`)]);
	});

	it("lowers a listed file's length when it shrinks, and drops it at the limit", () => {
		if (length - 1 > FILE_SIZE_LIMIT) {
			expect(messages({ [file]: lines(length - 1) })).toEqual([expect.stringContaining("lower its length")]);
		}
		expect(messages({ [file]: lines(FILE_SIZE_LIMIT) })).toEqual([expect.stringContaining("remove it from")]);
	});

	it("leaves a file with layer lines free to shrink (strip-demo shortens it)", () => {
		expect(messages({ [file]: lines(FILE_SIZE_LIMIT, "const kept = 1; // @taskline") })).toEqual([]);
	});

	it("names an entry whose file is gone", () => {
		const found = messages({ "scripts/standard/sizes.ts": "" });
		expect(found).toHaveLength(Object.keys(OVERSIZED_FILES).length);
		expect(found[0]).toContain("is gone: remove its entry");
	});
});
