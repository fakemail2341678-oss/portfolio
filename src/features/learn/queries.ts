import { queryOptions } from "@tanstack/react-query";
import { getLearnCourse, getLearnLesson, getLearnReference, searchLearn } from "@/functions/learn";
import { learnKeys } from "./keys";

/** The data is built from the source once per server start: it never changes while a page is open. */
const STATIC = { staleTime: Number.POSITIVE_INFINITY } as const;

/** The course's introduction and modules (/dev/learn). */
export const learnCourseQueryOptions = () =>
	queryOptions({ queryKey: learnKeys.course(), queryFn: () => getLearnCourse(), ...STATIC });

/** One lesson with the course's outline and its neighbours (/dev/learn/<slug>); null for no such lesson. */
export const learnLessonQueryOptions = (slug: string) =>
	queryOptions({ queryKey: learnKeys.lesson(slug), queryFn: () => getLearnLesson({ data: { slug } }), ...STATIC });

/** The reference's folders and one folder's exports ("" for the first folder). */
export const learnReferenceQueryOptions = (area: string) =>
	queryOptions({
		queryKey: learnKeys.reference(area),
		queryFn: () => getLearnReference({ data: { area } }),
		...STATIC,
	});

/** The lessons' sections and the exports that match `q`. */
export const learnSearchQueryOptions = (q: string) =>
	queryOptions({ queryKey: learnKeys.search(q), queryFn: () => searchLearn({ data: { q } }), ...STATIC });
