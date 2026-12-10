import { z } from "zod";
import type { LearnBlock, LearnCourse, LearnLesson, LearnSectionHit } from "@/features/learn/schema";
import { isoDateTime } from "@/lib/crud/schema";
import { SLUG_PATTERN } from "@/lib/slug";

/**
 * What only the server knows of a quiz (decision 0452, `scripts/learn/quiz.ts`): the right answer
 * (a choice, or a line of the code, from 0), the answers it takes, why, and its version, which
 * changes with the question, the choices, the code or the answer.
 */
export type SikaiQuizKey = {
	lesson: string;
	id: string;
	version: string;
	answer: number;
	valid: number[];
	why: LearnBlock[];
};

/**
 * Sikai's data (/dev/learn, decisions 0449, 0452): the course of `docs/course/`, built by the Learn
 * engine (`scripts/learn/`), so its types are the Learn feature's, and its quizzes' keys, which
 * never leave the server. `tests/server/sikai.test.ts` checks that the engine's answer fits them.
 */
export type SikaiData = { course: LearnCourse; lessons: LearnLesson[]; quizzes: SikaiQuizKey[] };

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

/** A quiz's id in its lesson, or a lesson's slug. */
const slug = () => z.string().max(80).regex(SLUG_PATTERN);

/** getSikaiAnswers' input: the lesson whose quizzes' answers to read. */
export const sikaiAnswersInputSchema = z.strictObject({ lesson: slug() });

/** getSikaiAnswers' input. */
export type SikaiAnswersInput = z.infer<typeof sikaiAnswersInputSchema>;

/** submitSikaiAnswer's input: the quiz, and the choice or the line of its code picked, from 0. */
export const sikaiAnswerInputSchema = z.strictObject({
	lesson: slug(),
	quiz: slug(),
	answer: z.number().int().min(0).max(9999),
});

/** submitSikaiAnswer's input. */
export type SikaiAnswerInput = z.infer<typeof sikaiAnswerInputSchema>;

/**
 * A learner's answer to a quiz (decision 0452), as it leaves the server: `id` is the quiz's id in
 * its lesson, `answer` what they picked, `correct` whether it was right, and, now that they have
 * answered, `right` (the right choice or line) and `why`.
 */
export const sikaiAnswerSchema = z.object({
	id: z.string(),
	answer: z.number().int(),
	correct: z.boolean(),
	answeredAt: isoDateTime(),
	right: z.number().int(),
	why: z.array(z.custom<LearnBlock>()),
});

/** A learner's answer to a quiz. */
export type SikaiAnswer = z.output<typeof sikaiAnswerSchema>;
