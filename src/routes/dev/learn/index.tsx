import { createFileRoute } from "@tanstack/react-router";
import { CoursePage } from "@/features/learn/components/course-page";
import { ensureQuery } from "@/lib/query";
import { privateHead } from "@/lib/seo";
import { m } from "@/paraglide/messages";

/** /dev/learn: the course, its modules and lessons (decision 0447). */
export const Route = createFileRoute("/dev/learn/")({
	loader: async ({ context }) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const { learnCourseQueryOptions } = await import("@/features/learn/queries");
		await ensureQuery(context.queryClient, learnCourseQueryOptions());
	},
	head: () => privateHead(m.learn_title()),
	component: CoursePage,
});
