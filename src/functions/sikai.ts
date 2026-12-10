import { createServerFn } from "@tanstack/react-start";
import type { LearnCourseOutline, LearnLessonPage } from "@/features/learn/schema";
import { type SikaiSearchResult, sikaiLessonInputSchema, sikaiSearchInputSchema } from "@/features/sikai/schema";
import { zodInput } from "@/functions/_lib/validator";
import { requireDev } from "@/middleware/dev";
import { getCourse, getLesson, search } from "@/server/sikai/service";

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
