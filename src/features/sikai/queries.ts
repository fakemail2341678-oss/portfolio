import { mutationOptions, queryOptions } from "@tanstack/react-query";
import {
	getSikaiAnswers,
	getSikaiCourse,
	getSikaiLesson,
	getSikaiProgress,
	searchSikai,
	setSikaiRead,
	submitSikaiAnswer,
} from "@/functions/sikai";
import { sikaiKeys } from "./keys";
import type { SikaiAnswer, SikaiAnswerInput, SikaiProgress, SikaiReadInput } from "./schema";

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
 * The learner's answers to a lesson's quizzes, each with the right answer and why (decision 0452).
 * Signed out (`userId` null), none, without asking the server: answering needs an account.
 */
export const sikaiAnswersQueryOptions = (userId: string | null, lesson: string) =>
	queryOptions({
		queryKey: sikaiKeys.answers(userId ?? "", lesson),
		queryFn: (): Promise<SikaiAnswer[]> =>
			userId ? getSikaiAnswers({ data: { lesson } }) : Promise.resolve<SikaiAnswer[]>([]),
	});

/**
 * Sikai's writes, run by useCrudMutation. Marking a card read or unread (over `sikaiReadRows`,
 * ./collection.ts) sets its state, so sending it again changes nothing. An answer to a quiz waits
 * for the server, which alone knows whether it is right (decision 0452); it replaces the last one.
 */
export const sikaiMutations = {
	setRead: () =>
		mutationOptions({
			mutationKey: [...sikaiKeys.all, "read"],
			mutationFn: (input: SikaiReadInput) => setSikaiRead({ data: input }),
		}),
	submitAnswer: () =>
		mutationOptions({
			mutationKey: [...sikaiKeys.all, "answer"],
			mutationFn: (input: SikaiAnswerInput) => submitSikaiAnswer({ data: input }),
		}),
};
