import { createServerFn } from "@tanstack/react-start";
import type { LearnCourseOutline, LearnLessonPage } from "@/features/learn/schema";
import {
	type SikaiAnswer,
	type SikaiProgress,
	type SikaiSearchResult,
	sikaiAnswerInputSchema,
	sikaiAnswersInputSchema,
	sikaiLessonInputSchema,
	sikaiReadInputSchema,
	sikaiSearchInputSchema,
} from "@/features/sikai/schema";
import { zodInput } from "@/functions/_lib/validator";
import { requireDev } from "@/middleware/dev";
import { requireSikaiUser, withSikaiServices } from "@/middleware/sikai";
import { getAnswers, getCourse, getLesson, getProgress, search, setRead, submitAnswer } from "@/server/sikai/service";

/** /dev/learn: Sikai's introduction and its modules with their lessons. Dev-only, like the pages. */
export const getSikaiCourse = createServerFn({ method: "GET" })
	.middleware([requireDev])
	.handler((): Promise<LearnCourseOutline> => getCourse());

/** /dev/learn/<lesson>: one lesson, its code from the real files with its notes, and its neighbours (null: none). */
export const getSikaiLesson = createServerFn({ method: "GET" })
	.middleware([requireDev])
	.validator(zodInput(sikaiLessonInputSchema))
	.handler(({ data }): Promise<LearnLessonPage | null> => getLesson(data.slug));

/** /dev/learn/search: the lessons' sections that hold every word of `q`. */
export const searchSikai = createServerFn({ method: "GET" })
	.middleware([requireDev])
	.validator(zodInput(sikaiSearchInputSchema))
	.handler(({ data }): Promise<SikaiSearchResult> => search(data.q));

/** The signed-in learner's progress (a guest's too): the cards they marked read (decision 0451). */
export const getSikaiProgress = createServerFn({ method: "GET" })
	.middleware([requireSikaiUser, withSikaiServices])
	.handler(({ context }): Promise<SikaiProgress> => getProgress(context));

/** Marks one of the course's cards read or unread for the learner. */
export const setSikaiRead = createServerFn({ method: "POST" })
	.middleware([requireSikaiUser, withSikaiServices])
	.validator(zodInput(sikaiReadInputSchema))
	.handler(({ data, context }): Promise<void> => setRead(context, data));

/** The learner's answers to a lesson's quizzes, each with the right answer and why (decision 0452). */
export const getSikaiAnswers = createServerFn({ method: "GET" })
	.middleware([requireSikaiUser, withSikaiServices])
	.validator(zodInput(sikaiAnswersInputSchema))
	.handler(({ data, context }): Promise<SikaiAnswer[]> => getAnswers(context, data));

/** Checks the learner's answer to a quiz on the server and keeps it, replacing an earlier one. */
export const submitSikaiAnswer = createServerFn({ method: "POST" })
	.middleware([requireSikaiUser, withSikaiServices])
	.validator(zodInput(sikaiAnswerInputSchema))
	.handler(({ data, context }): Promise<SikaiAnswer> => submitAnswer(context, data));
