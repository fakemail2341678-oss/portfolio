import { pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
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
