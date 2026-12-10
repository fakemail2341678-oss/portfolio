import "@tanstack/react-start/server-only";
import type { LearnCourseOutline, LearnLessonPage } from "@/features/learn/schema";
import { SEARCH_LIMIT } from "@/features/learn/schema";
import { callNumbers } from "@/features/sikai/lib/call-number";
import {
	type SikaiData,
	type SikaiProgress,
	type SikaiReadInput,
	type SikaiSearchResult,
	sikaiReadMarkSchema,
} from "@/features/sikai/schema";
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

/** A guest's read cards, handed to the account it signs up or in as (`./guest-data.ts`). */
export const claimProgress = (tx: Tx, fromUserId: string, toUserId: string) =>
	repo.transferRead(tx, fromUserId, toUserId);
