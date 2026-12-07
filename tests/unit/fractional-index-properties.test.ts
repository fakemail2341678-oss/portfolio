import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
	generateKeyBetween,
	generateKeysBetween,
	isOrderKey,
	keyBetweenNeighbours,
	MAX_ORDER_KEY_LENGTH,
} from "@/lib/fractional-index";

/**
 * Property tests of order keys (Part 9 Task 123): any sequence of moves keeps a list in order,
 * and every key the app makes is one its server accepts.
 */

/** A list's keys after a sequence of inserts, each at a position the sequence picks. */
const keysAfterInserts = (positions: number[]) => {
	const keys: string[] = [];
	for (const position of positions) {
		const at = position % (keys.length + 1);
		keys.splice(at, 0, generateKeyBetween(keys[at - 1] ?? null, keys[at] ?? null));
	}
	return keys;
};

/** Two keys in order, from a list made by inserts. */
const orderedPair = fc.array(fc.nat(), { minLength: 2, maxLength: 40 }).chain((positions) => {
	const keys = keysAfterInserts(positions);
	return fc
		.tuple(fc.nat({ max: keys.length - 2 }), fc.nat({ max: keys.length - 1 }))
		.filter(([a, b]) => b > a)
		.map(([a, b]) => [keys[a] as string, keys[b] as string] as const);
});

describe("order keys", () => {
	it("any sequence of inserts keeps the list sorted, distinct and valid", () => {
		fc.assert(
			fc.property(fc.array(fc.nat(), { maxLength: 80 }), (positions) => {
				const keys = keysAfterInserts(positions);
				expect(keys).toEqual([...keys].sort());
				expect(new Set(keys).size).toBe(keys.length);
				for (const key of keys) expect(isOrderKey(key)).toBe(true);
			}),
		);
	});

	it("a key between two neighbours sorts between them", () => {
		fc.assert(
			fc.property(orderedPair, ([a, b]) => {
				const key = generateKeyBetween(a, b);
				expect(a < key && key < b).toBe(true);
				expect(isOrderKey(key)).toBe(true);
			}),
		);
	});

	it("n keys between two neighbours are in order between them", () => {
		fc.assert(
			fc.property(orderedPair, fc.integer({ min: 1, max: 30 }), ([a, b], count) => {
				const keys = generateKeysBetween(a, b, count);
				expect(keys).toHaveLength(count);
				expect([a, ...keys, b]).toEqual([a, ...keys, b].sort());
				expect(new Set(keys).size).toBe(count);
			}),
		);
	});

	it("a move between neighbours never fails, crossed or not", () => {
		const key = orderedPair.map(([a]) => a);
		fc.assert(
			fc.property(fc.option(key), fc.option(key), (before, after) => {
				const moved = keyBetweenNeighbours(before, after);
				expect(isOrderKey(moved)).toBe(true);
				if (before !== null) expect(moved > before).toBe(true);
			}),
		);
	});

	it("repeatedly halving one gap keeps every key acceptable while it fits", () => {
		fc.assert(
			fc.property(fc.boolean(), fc.integer({ min: 1, max: 200 }), (towardStart, steps) => {
				let low = "a0";
				let high = "a1";
				for (let step = 0; step < steps; step += 1) {
					const key = generateKeyBetween(low, high);
					if (key.length > MAX_ORDER_KEY_LENGTH) {
						// Past the cap the server refuses the key: the caller must rebalance first.
						expect(isOrderKey(key)).toBe(false);
						return;
					}
					expect(isOrderKey(key)).toBe(true);
					if (towardStart) high = key;
					else low = key;
				}
			}),
		);
	});

	it("whatever a client sends, the check answers and never throws", () => {
		// Mostly well-formed shapes (a head letter, then base-62 digits), so many are accepted.
		const base62 = fc.constantFrom(..."0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz");
		const shaped = fc
			.tuple(fc.constantFrom(..."ABYZabyz"), fc.array(base62, { maxLength: 70 }))
			.map(([head, digits]) => head + digits.join(""));
		fc.assert(
			fc.property(fc.oneof(shaped, fc.string({ maxLength: 80 })), (value) => {
				if (!isOrderKey(value)) return;
				expect(value.length).toBeLessThanOrEqual(MAX_ORDER_KEY_LENGTH);
				// A key the server accepts is one a client can place an item on either side of.
				expect(generateKeyBetween(value, null) > value).toBe(true);
				expect(generateKeyBetween(null, value) < value).toBe(true);
				expect(keyBetweenNeighbours(value, value) > value).toBe(true);
			}),
			{ numRuns: 2000 },
		);
	});
});
