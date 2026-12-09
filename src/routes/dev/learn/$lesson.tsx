import { createFileRoute, notFound } from "@tanstack/react-router";
import { LessonPage } from "@/features/learn/components/lesson-page";
import { learnLessonParamSchema } from "@/features/learn/search";
import { loaderTitleCrumb } from "@/lib/breadcrumbs";
import { parseParams } from "@/lib/list/params";
import { ensureQuery } from "@/lib/query";
import { privateHead } from "@/lib/seo";

/** /dev/learn/<lesson>: one lesson of the course, its code with its line notes (decision 0447). */
export const Route = createFileRoute("/dev/learn/$lesson")({
	// Not a slug -> can't be a lesson: the route doesn't match and the 404 needs no query.
	params: { parse: (raw) => parseParams(learnLessonParamSchema, raw) },
	loader: async ({ context, params }) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const { learnLessonQueryOptions } = await import("@/features/learn/queries");
		const page = await ensureQuery(context.queryClient, learnLessonQueryOptions(params.lesson));
		if (!page) throw notFound();
		return { title: page.lesson.title };
	},
	staticData: { breadcrumb: loaderTitleCrumb },
	head: ({ loaderData }) => privateHead(loaderData?.title),
	component: LessonPage,
});
