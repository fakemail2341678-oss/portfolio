import { queryOptions } from "@tanstack/react-query";
import { getSikaiCourse, getSikaiLesson, searchSikai } from "@/functions/sikai";
import { sikaiKeys } from "./keys";

/** The course is built from the source once per server start: it never changes while a page is open. */
const STATIC = { staleTime: Number.POSITIVE_INFINITY } as const;

/** The course's introduction and modules with their lessons (/dev/learn). */
export const sikaiCourseQueryOptions = () =>
	queryOptions({ queryKey: sikaiKeys.course(), queryFn: () => getSikaiCourse(), ...STATIC });

/** One lesson with the course's outline and its neighbours (/dev/learn/<slug>); null for no such lesson. */
export const sikaiLessonQueryOptions = (slug: string) =>
	queryOptions({ queryKey: sikaiKeys.lesson(slug), queryFn: () => getSikaiLesson({ data: { slug } }), ...STATIC });

/** The lessons' sections that hold every word of `q` (/dev/learn/search). */
export const sikaiSearchQueryOptions = (q: string) =>
	queryOptions({ queryKey: sikaiKeys.search(q), queryFn: () => searchSikai({ data: { q } }), ...STATIC });
