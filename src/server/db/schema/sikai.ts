import { boolean, integer, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "./auth";

/**
 * Sikai's progress (`sikai_progress`, decision 0451): one row per card a learner marked read,
 * keyed by the learner and the lesson's slug, so marking it twice is one row. A guest's rows move
 * to the account it signs up or in as (`src/server/sikai/guest-data.ts`); a lesson removed from
 * the course leaves its row, which the reads skip.
 */
export const sikaiProgress = pgTable(
	"sikai_progress",
	{
		ownerId: text()
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		/** The lesson's slug (`docs/course/lessons/<slug>.md`). */
		lesson: text().notNull(),
		/** When the learner marked it read. */
		readAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
	},
	(table) => [primaryKey({ columns: [table.ownerId, table.lesson] })],
);

/**
 * Sikai's quiz answers (`sikai_answers`, decision 0452), beside the progress: a learner's last
 * answer to each quiz, checked on the server. Keyed by the learner, the lesson and the quiz's id,
 * so answering again replaces it. `version` is the quiz's when it was answered: an answer to a
 * quiz that has changed since is not shown. A guest's rows move to its account, as its marks do.
 */
export const sikaiAnswers = pgTable(
	"sikai_answers",
	{
		ownerId: text()
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		/** The lesson's slug. */
		lesson: text().notNull(),
		/** The quiz's id in its lesson (```quiz <id>). */
		quiz: text().notNull(),
		/** The quiz's version when it was answered (`scripts/learn/quiz.ts`). */
		version: text().notNull(),
		/** The choice, or the line of the code, the learner picked, from 0. */
		answer: integer().notNull(),
		/** Whether it was the right one. */
		correct: boolean().notNull(),
		/** When the learner answered. */
		answeredAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
	},
	(table) => [primaryKey({ columns: [table.ownerId, table.lesson, table.quiz] })],
);
