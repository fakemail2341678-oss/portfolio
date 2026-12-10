import { z } from "zod";
import type { LearnCourse, LearnLesson, LearnSectionHit } from "@/features/learn/schema";
import { isoDateTime } from "@/lib/crud/schema";
import { SLUG_PATTERN } from "@/lib/slug";

/**
 * Sikai's data (/dev/learn, decision 0449): the course of `docs/course/`, built by the Learn engine
 * (`scripts/learn/`), so its types are the Learn feature's. `tests/server/sikai.test.ts` checks
 * that the engine's answer fits them.
 */
export type SikaiData = { course: LearnCourse; lessons: LearnLesson[] };

/** A search's hit: a lesson's section (`id` "" for its introduction) and the lesson's call number. */
export type SikaiSearchHit = LearnSectionHit & { number: string };

/** A search's hits, at most SEARCH_LIMIT, and how many there were. */
export type SikaiSearchResult = { hits: SikaiSearchHit[]; total: number };

/** getSikaiLesson's input: the lesson's slug. */
export const sikaiLessonInputSchema = z.strictObject({ slug: z.string().max(80) });

/** searchSikai's input: the words to look for. */
export const sikaiSearchInputSchema = z.strictObject({ q: z.string().trim().min(1).max(120) });

/**
 * A card the learner marked read (decision 0451), as it leaves the server: `id` is the lesson's
 * slug (one mark per lesson, so a collection can key it), `readAt` when it was marked.
 */
export const sikaiReadMarkSchema = z.object({ id: z.string(), readAt: isoDateTime() });

/** A card the learner marked read. */
export type SikaiReadMark = z.output<typeof sikaiReadMarkSchema>;

/** The learner's progress: the cards they marked read, newest first. */
export type SikaiProgress = { read: SikaiReadMark[] };

/** setSikaiRead's input: a lesson, and whether it is now read. Sent twice, it changes nothing more. */
export const sikaiReadInputSchema = z.strictObject({
	lesson: z.string().max(80).regex(SLUG_PATTERN),
	read: z.boolean(),
});

/** setSikaiRead's input. */
export type SikaiReadInput = z.infer<typeof sikaiReadInputSchema>;
