import { createFileRoute, notFound } from "@tanstack/react-router";
import { LessonPage } from "@/features/sikai/components/lesson-page";
import { sikaiTitle } from "@/features/sikai/lib/brand";
import { hasQuizzes } from "@/features/sikai/lib/quiz";
import { sikaiLessonParamSchema } from "@/features/sikai/search";
import { parseParams } from "@/lib/list/params";
import { ensureQuery } from "@/lib/query";

/** /dev/learn/<lesson>: one card of the course, its code with its line notes, the drawer beside it (decision 0449). */
export const Route = createFileRoute("/_sikai/dev/learn/$lesson")({
	// Not a slug -> can't be a lesson: the route doesn't match and the 404 needs no query.
	params: { parse: (raw) => parseParams(sikaiLessonParamSchema, raw) },
	loader: async ({ context, params }) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const { sikaiAnswersQueryOptions, sikaiLessonQueryOptions, sikaiProgressQueryOptions } = await import(
			"@/features/sikai/queries"
		);
		const userId = context.session?.user.id ?? null;
		// The cards the learner marked read, beside the lesson (none signed out, without a call).
		const [page] = await Promise.all([
			ensureQuery(context.queryClient, sikaiLessonQueryOptions(params.lesson)),
			ensureQuery(context.queryClient, sikaiProgressQueryOptions(userId)),
		]);
		if (!page) throw notFound();
		// The learner's answers to its quizzes, when it has any (decision 0452).
		if (hasQuizzes(page.lesson))
			await ensureQuery(context.queryClient, sikaiAnswersQueryOptions(userId, params.lesson));
		return { title: page.lesson.title };
	},
	head: ({ loaderData }) => ({ meta: [{ title: sikaiTitle(loaderData?.title) }] }),
	component: LessonPage,
});
