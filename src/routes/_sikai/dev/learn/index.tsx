import { createFileRoute } from "@tanstack/react-router";
import { CoursePage } from "@/features/sikai/components/course-page";
import { sikaiTitle } from "@/features/sikai/lib/brand";
import { ensureQuery } from "@/lib/query";
import { m } from "@/paraglide/messages";

/** /dev/learn: Sikai's drawer, every module and its lessons in order (decision 0449). */
export const Route = createFileRoute("/_sikai/dev/learn/")({
	loader: async ({ context }) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const { sikaiCourseQueryOptions } = await import("@/features/sikai/queries");
		await ensureQuery(context.queryClient, sikaiCourseQueryOptions());
	},
	head: () => ({ meta: [{ title: sikaiTitle(m.sikai_course_title()) }] }),
	component: CoursePage,
});
