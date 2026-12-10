import { describe, expect, it } from "vitest";
import { nextCard } from "@/features/sikai/lib/place";

/** Your place in Sikai's course (decision 0451): the card to read next, from the cards marked read. */
const ORDER = ["a", "b", "c", "d", "e"];
const mark = (id: string, readAt: string) => ({ id, readAt });

describe("nextCard", () => {
	it("is the first card when nothing is read", () => {
		expect(nextCard(ORDER, [])).toBe("a");
	});

	it("goes on after the card marked last, even when the learner skipped ahead", () => {
		expect(nextCard(ORDER, [mark("a", "2026-12-10T08:00:00Z"), mark("c", "2026-12-10T09:00:00Z")])).toBe("d");
	});

	it("skips the cards already read after it", () => {
		expect(nextCard(ORDER, [mark("d", "2026-12-10T08:00:00Z"), mark("b", "2026-12-10T09:00:00Z")])).toBe("c");
		expect(nextCard(ORDER, [mark("c", "2026-12-10T08:00:00Z"), mark("b", "2026-12-10T09:00:00Z")])).toBe("d");
	});

	it("comes back to the first unread card from the start after the last card", () => {
		expect(nextCard(ORDER, [mark("b", "2026-12-10T08:00:00Z"), mark("e", "2026-12-10T09:00:00Z")])).toBe("a");
	});

	it("is none when every card is read", () => {
		expect(
			nextCard(
				ORDER,
				ORDER.map((id, index) => mark(id, `2026-12-10T0${index}:00:00Z`)),
			),
		).toBeUndefined();
	});

	it("starts from the first card when the card marked last left the course", () => {
		expect(nextCard(ORDER, [mark("a", "2026-12-10T08:00:00Z"), mark("gone", "2026-12-10T09:00:00Z")])).toBe("b");
	});
});
