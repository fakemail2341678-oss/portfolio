import { describe, expect, it } from "vitest";
import type { ChaalEventGame } from "@/features/chaal/live/lib/events";
import {
	canPlay,
	gamePace,
	initialPace,
	paceText,
	reasonText,
	sentText,
	timeLeftText,
} from "@/features/chaal/play/lib/online";
import type { ChaalConnection } from "@/features/chaal/schema";

/** The play hub's online rules and words (Task 28): who can play, paces, a sent challenge, time left. */

const connection = (change: Partial<ChaalConnection> = {}): ChaalConnection => ({
	lichessId: "asha",
	username: "Asha",
	title: null,
	scopes: [],
	connectedAt: "2026-12-01T00:00:00.000Z",
	lastUsedAt: null,
	expiresAt: null,
	revoked: false,
	needsScopesFor: [],
	...change,
});

describe("canPlay", () => {
	it("needs a connection that isn't revoked and has play's scopes", () => {
		expect(canPlay(connection())).toBe(true);
		expect(canPlay(connection({ needsScopesFor: ["puzzles"] }))).toBe(true);
		expect(canPlay(connection({ revoked: true }))).toBe(false);
		expect(canPlay(connection({ needsScopesFor: ["play"] }))).toBe(false);
		expect(canPlay(null)).toBe(false);
		expect(canPlay(undefined)).toBe(false);
	});
});

describe("paces", () => {
	it("takes the URL's pace only when it reads", () => {
		expect(initialPace("300+3", "600+5")).toBe("300+3");
		expect(initialPace("d3", "600+5")).toBe("d3");
		expect(initialPace("nonsense", "600+5")).toBe("600+5");
		expect(initialPace(undefined, "600+5")).toBe("600+5");
	});

	it("says a clock or days in the summary's words, and nothing for a pace that doesn't read", () => {
		expect(paceText("600+5")).toBe("10+5");
		expect(paceText("d3")).toBe("3 d");
		expect(paceText("nonsense")).toBe("");
	});

	it("names a game's speed and mode, and an unknown speed as Lichess wrote it", () => {
		const game = (speed: string, rated: boolean) => ({ speed, rated }) as ChaalEventGame;
		expect(gamePace(game("rapid", true))).toBe("Rapid · Rated");
		expect(gamePace(game("bullet", false))).toBe("bullet · Casual");
	});
});

describe("a sent challenge", () => {
	it("says why it was declined, in Chaal's words, and a reason it doesn't know as the generic one", () => {
		expect(reasonText("later")).toBe("Later, please.");
		expect(reasonText("whatever")).toBe("Not now, thanks.");
		expect(sentText({ state: "declined", username: "Asha", id: "c1" }, "later")).toBe("Asha declined. Later, please.");
		expect(sentText({ state: "declined", username: "Asha", id: null }, null)).toBe("Asha declined.");
	});

	it("tells a missing player from another refusal", () => {
		expect(sentText({ state: "waiting", username: "Asha", id: "c1" }, null)).toBe("Waiting for Asha to answer…");
		expect(
			sentText(
				{ state: "failed", username: "Asha", end: { kind: "refused", status: 404, error: null, reason: null } },
				null,
			),
		).toBe("There's no Lichess player called Asha.");
		expect(sentText({ state: "failed", username: "Asha", end: null }, null)).toContain("didn't send the challenge");
	});
});

describe("timeLeftText", () => {
	it("says the two largest units, down to seconds, never below zero", () => {
		expect(timeLeftText(2 * 86_400 + 4 * 3_600 + 59)).toBe("2 d 4 h");
		expect(timeLeftText(5 * 3_600 + 10 * 60)).toBe("5 h 10 min");
		expect(timeLeftText(12 * 60 + 30)).toBe("12 min");
		expect(timeLeftText(45.7)).toBe("45 s");
		expect(timeLeftText(-3)).toBe("0 s");
	});
});
