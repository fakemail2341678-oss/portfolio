import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { SikaiData, SikaiQuizKey } from "@/features/sikai/schema";
import * as schema from "@/server/db/schema";
import { claimGuest } from "@/server/guests/service";
import { getAnswers, type SikaiServices, submitAnswer } from "@/server/sikai/service";
import { buildSikai } from "../../scripts/learn/learn";
import { createTestDb } from "../utils/test-db";

/**
 * Sikai's quiz answers (decision 0452) over the real course and PGlite: checked on the server,
 * the last answer kept per learner, an answer the quiz doesn't take refused, an answer to an older
 * version of the quiz hidden, and a guest's answers handed to the account it signs up as.
 */
vi.mock("virtual:sikai", async () => {
	const { buildSikai } = await import("../../scripts/learn/learn");
	const sikai: SikaiData = buildSikai();
	return { default: sikai };
});

const sikai: SikaiData = buildSikai();
const keyOf = (ask: "choice" | "line"): SikaiQuizKey => {
	for (const lesson of sikai.lessons)
		for (const section of lesson.sections)
			for (const block of section.blocks)
				if (block.kind === "quiz" && block.ask === ask) {
					const key = sikai.quizzes.find((each) => each.lesson === lesson.slug && each.id === block.id);
					if (key) return key;
				}
	throw new Error(`the course has no ${ask} quiz`);
};
const choice = keyOf("choice");
const line = keyOf("line");
const wrongOf = (key: SikaiQuizKey) => key.valid.find((answer) => answer !== key.answer) ?? 0;

let env: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
	env = await createTestDb("admin-1", (db) =>
		db.insert(schema.user).values([
			{ id: "member", name: "Member", email: "member@example.com", role: "user" },
			{ id: "other", name: "Other", email: "other@example.com", role: "user" },
			{ id: "guest", name: "Guest", email: "g@anonymous.placeholder.invalid", isAnonymous: true },
		]),
	);
}, 60_000);
afterAll(() => env.close());
beforeEach(() => env.reset());

const as = (id: string, isGuest = false): SikaiServices => ({ db: env.db, learner: { id, isGuest } });
const at = (iso: string) => new Date(iso);
const answer = (who: string, key: SikaiQuizKey, picked: number, when?: Date) =>
	submitAnswer(as(who), { lesson: key.lesson, quiz: key.id, answer: picked }, when);

describe("answering a quiz", () => {
	it("checks the answer on the server and keeps it, with the right one and why", async () => {
		const verdict = await answer("member", choice, choice.answer, at("2026-12-10T08:00:00Z"));
		expect(verdict).toEqual({
			id: choice.id,
			answer: choice.answer,
			correct: true,
			answeredAt: "2026-12-10T08:00:00.000Z",
			right: choice.answer,
			why: choice.why,
		});
		expect(await getAnswers(as("member"), { lesson: choice.lesson })).toEqual([verdict]);
		expect(await getAnswers(as("other"), { lesson: choice.lesson })).toEqual([]);
	});

	it("keeps the last answer: a wrong one, then the right one", async () => {
		const wrong = await answer("member", line, wrongOf(line), at("2026-12-10T08:00:00Z"));
		expect(wrong).toMatchObject({ correct: false, right: line.answer });
		await answer("member", line, line.answer, at("2026-12-10T09:00:00Z"));
		// Sent again (a lost answer): still one row.
		await answer("member", line, line.answer, at("2026-12-10T09:00:00Z"));
		expect(await getAnswers(as("member"), { lesson: line.lesson })).toEqual([
			expect.objectContaining({
				id: line.id,
				answer: line.answer,
				correct: true,
				answeredAt: "2026-12-10T09:00:00.000Z",
			}),
		]);
	});

	it("refuses a lesson or a quiz that isn't there, and an answer the quiz doesn't take", async () => {
		await expect(
			submitAnswer(as("member"), { lesson: "no-such-lesson", quiz: choice.id, answer: 0 }),
		).rejects.toMatchObject({ code: "NOT_FOUND" });
		await expect(
			submitAnswer(as("member"), { lesson: choice.lesson, quiz: "no-such-quiz", answer: 0 }),
		).rejects.toMatchObject({ code: "NOT_FOUND" });
		await expect(answer("member", choice, choice.valid.length)).rejects.toMatchObject({ code: "VALIDATION" });
		// A line of the code with nothing on it (or past its end) is not a choice.
		const bare = Array.from({ length: Math.max(...line.valid) + 2 }, (_, index) => index).find(
			(index) => !line.valid.includes(index),
		);
		await expect(answer("member", line, bare ?? 9999)).rejects.toMatchObject({ code: "VALIDATION" });
		await expect(getAnswers(as("member"), { lesson: "no-such-lesson" })).rejects.toMatchObject({ code: "NOT_FOUND" });
	});

	it("hides an answer to an older version of the quiz, and to a quiz the lesson no longer has", async () => {
		await env.db.insert(schema.sikaiAnswers).values([
			{
				ownerId: "member",
				lesson: choice.lesson,
				quiz: choice.id,
				version: "0000000000000000",
				answer: 0,
				correct: false,
			},
			{ ownerId: "member", lesson: choice.lesson, quiz: "a-removed-quiz", version: "x", answer: 0, correct: true },
		]);
		expect(await getAnswers(as("member"), { lesson: choice.lesson })).toEqual([]);
	});

	it("answers none for a lesson without quizzes", async () => {
		const plain = sikai.lessons.find((lesson) => !sikai.quizzes.some((key) => key.lesson === lesson.slug));
		expect(plain).toBeDefined();
		expect(await getAnswers(as("member"), { lesson: plain?.slug ?? "" })).toEqual([]);
	});
});

describe("a guest who signs up", () => {
	it("hands its answers to the account, the account's own answer winning", async () => {
		await answer("guest", choice, wrongOf(choice), at("2026-12-10T09:00:00Z"));
		await answer("guest", line, line.answer, at("2026-12-10T09:30:00Z"));
		await answer("member", choice, choice.answer, at("2026-12-01T09:00:00Z"));
		expect(await claimGuest(env.db, "guest", "member")).toBe(true);
		expect(await getAnswers(as("member"), { lesson: choice.lesson })).toEqual([
			expect.objectContaining({ id: choice.id, correct: true, answeredAt: "2026-12-01T09:00:00.000Z" }),
		]);
		expect(await getAnswers(as("member"), { lesson: line.lesson })).toEqual([
			expect.objectContaining({ id: line.id, correct: true }),
		]);
		expect(await getAnswers(as("guest"), { lesson: line.lesson })).toEqual([]);
	});
});
