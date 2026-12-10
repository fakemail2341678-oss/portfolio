import { z } from "zod";
import type { LearnCourse, LearnLesson, LearnSectionHit } from "@/features/learn/schema";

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
