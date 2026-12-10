import "@tanstack/react-start/server-only";
import { and, desc, eq } from "drizzle-orm";
import { sikaiAnswers, sikaiProgress } from "@/server/db/schema";
import type { Db, Tx } from "@/server/db/types";

/**
 * Sikai's progress rows (decision 0451): the cards each learner marked read, and their answers to
 * the quizzes (0452). SQL only.
 */

// learn:start read
/** A learner's read cards, newest first. */
export async function listRead(db: Db, ownerId: string) {
	return db
		.select({ lesson: sikaiProgress.lesson, readAt: sikaiProgress.readAt })
		.from(sikaiProgress)
		.where(eq(sikaiProgress.ownerId, ownerId))
		.orderBy(desc(sikaiProgress.readAt), sikaiProgress.lesson);
}

/** Marks a card read; already read, it keeps the first time. */
export async function insertRead(tx: Tx, ownerId: string, lesson: string, readAt: Date): Promise<void> {
	await tx
		.insert(sikaiProgress)
		.values({ ownerId, lesson, readAt })
		.onConflictDoNothing({ target: [sikaiProgress.ownerId, sikaiProgress.lesson] });
}

/** Marks a card unread; not read, nothing changes. */
export async function deleteRead(tx: Tx, ownerId: string, lesson: string): Promise<void> {
	await tx.delete(sikaiProgress).where(and(eq(sikaiProgress.ownerId, ownerId), eq(sikaiProgress.lesson, lesson)));
}

/**
 * Moves a guest's read cards to an account (decision 0186): a card both read keeps the
 * account's time; the guest's rows go.
 */
export async function transferRead(tx: Tx, fromUserId: string, toUserId: string): Promise<void> {
	const rows = await tx
		.select({ lesson: sikaiProgress.lesson, readAt: sikaiProgress.readAt })
		.from(sikaiProgress)
		.where(eq(sikaiProgress.ownerId, fromUserId));
	if (rows.length === 0) return;
	await tx
		.insert(sikaiProgress)
		.values(rows.map((row) => ({ ...row, ownerId: toUserId })))
		.onConflictDoNothing({ target: [sikaiProgress.ownerId, sikaiProgress.lesson] });
	await tx.delete(sikaiProgress).where(eq(sikaiProgress.ownerId, fromUserId));
}
// learn:end read

/** A learner's answers to one lesson's quizzes. */
export async function listAnswers(db: Db, ownerId: string, lesson: string) {
	return db
		.select({
			quiz: sikaiAnswers.quiz,
			version: sikaiAnswers.version,
			answer: sikaiAnswers.answer,
			correct: sikaiAnswers.correct,
			answeredAt: sikaiAnswers.answeredAt,
		})
		.from(sikaiAnswers)
		.where(and(eq(sikaiAnswers.ownerId, ownerId), eq(sikaiAnswers.lesson, lesson)));
}

/** A learner's answer to a quiz: a new one, or the one before it replaced. Returns the row. */
export async function upsertAnswer(
	tx: Tx,
	row: {
		ownerId: string;
		lesson: string;
		quiz: string;
		version: string;
		answer: number;
		correct: boolean;
		answeredAt: Date;
	},
) {
	const [saved] = await tx
		.insert(sikaiAnswers)
		.values(row)
		.onConflictDoUpdate({
			target: [sikaiAnswers.ownerId, sikaiAnswers.lesson, sikaiAnswers.quiz],
			set: { version: row.version, answer: row.answer, correct: row.correct, answeredAt: row.answeredAt },
		})
		.returning({
			quiz: sikaiAnswers.quiz,
			answer: sikaiAnswers.answer,
			correct: sikaiAnswers.correct,
			answeredAt: sikaiAnswers.answeredAt,
		});
	return saved;
}

/** Moves a guest's answers to an account (decision 0186): a quiz both answered keeps the account's answer. */
export async function transferAnswers(tx: Tx, fromUserId: string, toUserId: string): Promise<void> {
	const rows = await tx
		.select({
			lesson: sikaiAnswers.lesson,
			quiz: sikaiAnswers.quiz,
			version: sikaiAnswers.version,
			answer: sikaiAnswers.answer,
			correct: sikaiAnswers.correct,
			answeredAt: sikaiAnswers.answeredAt,
		})
		.from(sikaiAnswers)
		.where(eq(sikaiAnswers.ownerId, fromUserId));
	if (rows.length === 0) return;
	await tx
		.insert(sikaiAnswers)
		.values(rows.map((row) => ({ ...row, ownerId: toUserId })))
		.onConflictDoNothing({ target: [sikaiAnswers.ownerId, sikaiAnswers.lesson, sikaiAnswers.quiz] });
	await tx.delete(sikaiAnswers).where(eq(sikaiAnswers.ownerId, fromUserId));
}
