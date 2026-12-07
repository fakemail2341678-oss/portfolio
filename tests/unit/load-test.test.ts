import { describe, expect, it } from "vitest";
import { percentile } from "../../scripts/load-test.ts";

/** The load test's percentile (scripts/load-test.ts, decision 0352): the nearest rank, from unsorted times. */
describe("percentile", () => {
	it("takes the nearest rank of the sorted values", () => {
		const times = [5, 1, 4, 2, 3, 10, 9, 8, 7, 6];
		expect(percentile(times, 0.5)).toBe(5);
		expect(percentile(times, 0.95)).toBe(10);
		expect(percentile(times, 0.9)).toBe(9);
		expect(percentile([7], 0.95)).toBe(7);
		expect(percentile([], 0.95)).toBe(0);
	});
});
