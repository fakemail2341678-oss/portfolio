import "@tanstack/react-start/server-only";
import type { LearnCourseOutline, LearnLessonPage } from "@/features/learn/schema";
import { SEARCH_LIMIT } from "@/features/learn/schema";
import { callNumbers } from "@/features/sikai/lib/call-number";
import {
	type SikaiAnswer,
	type SikaiAnswerInput,
	type SikaiAnswersInput,
	type SikaiData,
	type SikaiProgress,
	type SikaiQuizKey,
	type SikaiReadInput,
	type SikaiSearchResult,
	sikaiAnswerSchema,
	sikaiReadMarkSchema,
} from "@/features/sikai/schema";
import { AppError, internalError } from "@/lib/errors";
import { notFound } from "@/server/db/crud";
import { inTransaction } from "@/server/db/transaction";
import type { Db, Tx } from "@/server/db/types";
import { courseOutline, lessonPage, queryWords, searchSections } from "@/server/learn/course";
import * as repo from "./repository";

/** What a learner's calls get (`withSikaiServices`): the database and who is asking, guests included. */
export type SikaiServices = { db: Db; learner: { id: string; isGuest: boolean } };

/**
 * Sikai's reads (/dev/learn, decision 0449) over the course `vite/learn-plugin.ts` builds from
 * `docs/course/`, with the reads the documentation shares (`src/server/learn/course.ts`). Loaded on
 * first use, so a server that never serves /dev/learn never parses it. Dev-only, like the pages.
 */
const load = async (): Promise<SikaiData> => (await import("virtual:sikai")).default;

/** The course page: its introduction and every module with its lessons. */
export async function getCourse(): Promise<LearnCourseOutline> {
	return courseOutline(await load());
}

/** A lesson with the course's outline and its neighbours, or null when no lesson has that slug. */
export async function getLesson(slug: string): Promise<LearnLessonPage | null> {
	return lessonPage(await load(), slug);
}

/** The lessons' introductions and sections that hold every word of `q`, in the course's order. */
export async function search(q: string): Promise<SikaiSearchResult> {
	const data = await load();
	const numbers = callNumbers(courseOutline(data).modules);
	const hits = searchSections(data.lessons, queryWords(q));
	return {
		hits: hits.slice(0, SEARCH_LIMIT).map((hit) => ({ ...hit, number: numbers.get(hit.lesson) ?? "" })),
		total: hits.length,
	};
}

/**
 * The learner's progress (decision 0451): the cards they marked read, newest first. A card whose
 * lesson left the course keeps its row but isn't shown.
 */
export async function getProgress({ db, learner }: SikaiServices): Promise<SikaiProgress> {
	const [rows, data] = await Promise.all([repo.listRead(db, learner.id), load()]);
	const lessons = new Set(data.lessons.map((lesson) => lesson.slug));
	return {
		read: rows
			.filter((row) => lessons.has(row.lesson))
			.map((row) => sikaiReadMarkSchema.parse({ id: row.lesson, readAt: row.readAt })),
	};
}

/** Marks a lesson of the course read or unread for the learner. Sent again, it changes nothing more. */
export async function setRead(
	{ db, learner }: SikaiServices,
	{ lesson, read }: SikaiReadInput,
	now = new Date(),
): Promise<void> {
	const data = await load();
	if (!data.lessons.some((each) => each.slug === lesson)) throw notFound("Lesson");
	await inTransaction(db, (tx) =>
		read ? repo.insertRead(tx, learner.id, lesson, now) : repo.deleteRead(tx, learner.id, lesson),
	);
}

/** A saved answer as the learner sees it: with the right answer and why, now that they have answered. */
const answerOf = (key: SikaiQuizKey, row: { answer: number; correct: boolean; answeredAt: Date }): SikaiAnswer =>
	sikaiAnswerSchema.parse({
		id: key.id,
		answer: row.answer,
		correct: row.correct,
		answeredAt: row.answeredAt,
		right: key.answer,
		why: key.why,
	});

/**
 * The learner's answers to a lesson's quizzes (decision 0452). An answer to a quiz that changed
 * since (another version) or left the lesson isn't shown: the learner answers it again. A lesson
 * without quizzes asks the database nothing.
 */
export async function getAnswers(
	{ db, learner }: SikaiServices,
	{ lesson }: SikaiAnswersInput,
): Promise<SikaiAnswer[]> {
	const data = await load();
	if (!data.lessons.some((each) => each.slug === lesson)) throw notFound("Lesson");
	const keys = new Map(data.quizzes.filter((key) => key.lesson === lesson).map((key) => [key.id, key]));
	if (keys.size === 0) return [];
	const rows = await repo.listAnswers(db, learner.id, lesson);
	return rows.flatMap((row) => {
		const key = keys.get(row.quiz);
		return key && key.version === row.version ? [answerOf(key, row)] : [];
	});
}

/**
 * Checks the learner's answer to a quiz on the server, where the right one is (decision 0452), and
 * keeps it with their progress, replacing an earlier one. Sent again, the same answer is kept again.
 * An answer the quiz doesn't take (no such choice, or a line with nothing on it) is refused.
 */
export async function submitAnswer(
	{ db, learner }: SikaiServices,
	{ lesson, quiz, answer }: SikaiAnswerInput,
	now = new Date(),
): Promise<SikaiAnswer> {
	const data = await load();
	if (!data.lessons.some((each) => each.slug === lesson)) throw notFound("Lesson");
	const key = data.quizzes.find((each) => each.lesson === lesson && each.id === quiz);
	if (!key) throw notFound("Quiz");
	if (!key.valid.includes(answer)) throw new AppError("VALIDATION", `Quiz ${quiz} takes no answer ${answer}`);
	const row = { ownerId: learner.id, lesson, quiz, version: key.version, answer, correct: answer === key.answer };
	const saved = await inTransaction(db, (tx) => repo.upsertAnswer(tx, { ...row, answeredAt: now }));
	if (!saved) throw internalError("sikai_answers: the upsert returned no row");
	return answerOf(key, saved);
}

/** A guest's read cards and answers, handed to the account it signs up or in as (`./guest-data.ts`). */
export async function claimProgress(tx: Tx, fromUserId: string, toUserId: string): Promise<void> {
	await repo.transferRead(tx, fromUserId, toUserId);
	await repo.transferAnswers(tx, fromUserId, toUserId);
}
