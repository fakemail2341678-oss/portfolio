import { describe, expect, it } from "vitest";
import { dragOffset, SWIPE_DISTANCE, swipeStep } from "@/features/marquee/kit/lib/swipe";

/** The billboard's swipe (decision 0346). */
describe("swipeStep", () => {
	it("moves to the next slide on a drag left and the previous on a drag right", () => {
		expect(swipeStep(-SWIPE_DISTANCE, 0, 600)).toBe(1);
		expect(swipeStep(SWIPE_DISTANCE + 10, 4, 600)).toBe(-1);
	});

	it("takes a short quick flick, not a short slow drag", () => {
		expect(swipeStep(-30, 0, 120)).toBe(1);
		expect(swipeStep(-30, 0, 600)).toBe(0);
	});

	it("leaves an up-and-down drag to the page's scroll", () => {
		expect(swipeStep(-80, 120, 300)).toBe(0);
		expect(swipeStep(60, 60, 300)).toBe(0);
	});
});

describe("dragOffset", () => {
	it("follows half the pointer, at most a fifth of the width", () => {
		expect(dragOffset(-40, 1000)).toBe(-20);
		expect(dragOffset(900, 1000)).toBe(200);
		expect(dragOffset(-900, 1000)).toBe(-200);
	});
});
