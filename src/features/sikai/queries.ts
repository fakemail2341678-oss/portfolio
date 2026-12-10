import { mutationOptions, queryOptions } from "@tanstack/react-query";
import { getSikaiCourse, getSikaiLesson, getSikaiProgress, searchSikai, setSikaiRead } from "@/functions/sikai";
import { sikaiKeys } from "./keys";
import type { SikaiProgress, SikaiReadInput } from "./schema";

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

/** Signed out, there is no progress to ask for. */
const NO_PROGRESS: SikaiProgress = { read: [] };

/**
 * The learner's progress, the cards they marked read (decision 0451). Signed out (`userId` null),
 * none, without asking the server: reading needs no account (0449), so every page reads this.
 */
export const sikaiProgressQueryOptions = (userId: string | null) =>
	queryOptions({
		queryKey: sikaiKeys.progress(userId ?? ""),
		queryFn: (): Promise<SikaiProgress> => (userId ? getSikaiProgress() : Promise.resolve(NO_PROGRESS)),
	});

/**
 * Sikai's writes, run by useCrudMutation over `sikaiReadRows` (./collection.ts). Marking a card
 * read or unread sets its state, so sending it again changes nothing.
 */
export const sikaiMutations = {
	setRead: () =>
		mutationOptions({
			mutationKey: [...sikaiKeys.all, "read"],
			mutationFn: (input: SikaiReadInput) => setSikaiRead({ data: input }),
		}),
};
