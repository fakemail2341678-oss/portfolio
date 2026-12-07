import { describe, expect, it } from "vitest";
import { RULES } from "../../../scripts/standard/rules";
import { memoryTree } from "../../../scripts/standard/tree";
import { CONFORMING_FIXTURE, EXPECTED, FIXTURE } from "./fixture";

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
