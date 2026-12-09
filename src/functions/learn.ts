import { createServerFn } from "@tanstack/react-start";
import {
	type LearnCourseOutline,
	type LearnLessonPage,
	type LearnReference,
	type LearnSearchResult,
	learnLessonInputSchema,
	learnReferenceInputSchema,
	learnSearchInputSchema,
} from "@/features/learn/schema";
import { zodInput } from "@/functions/_lib/validator";
import { requireDev } from "@/middleware/dev";
import { getCourse, getLesson, getReference, search } from "@/server/learn/service";

/** /dev/learn: the course's introduction and its modules with their lessons. Dev-only, like the page. */
export const getLearnCourse = createServerFn({ method: "GET" })
	.middleware([requireDev])
	.handler((): Promise<LearnCourseOutline> => getCourse());

/** /dev/learn/<lesson>: one lesson, its code from the real files with its notes, and its neighbours (null: none). */
export const getLearnLesson = createServerFn({ method: "GET" })
	.middleware([requireDev])
	.validator(zodInput(learnLessonInputSchema))
	.handler(({ data }): Promise<LearnLessonPage | null> => getLesson(data.slug));

/** /dev/learn/reference: every shared folder, and one folder's exports with their docs and uses. */
export const getLearnReference = createServerFn({ method: "GET" })
	.middleware([requireDev])
	.validator(zodInput(learnReferenceInputSchema))
	.handler(({ data }): Promise<LearnReference> => getReference(data.area));

/** Searches the lessons and the reference for every word of `q`. */
export const searchLearn = createServerFn({ method: "GET" })
	.middleware([requireDev])
	.validator(zodInput(learnSearchInputSchema))
	.handler(({ data }): Promise<LearnSearchResult> => search(data.q));
