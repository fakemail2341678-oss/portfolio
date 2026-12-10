import { createFileRoute } from "@tanstack/react-router";
import { CoursePage } from "@/features/sikai/components/course-page";
import { sikaiTitle } from "@/features/sikai/lib/brand";
import { ensureQuery } from "@/lib/query";
import { m } from "@/paraglide/messages";

/** /dev/learn: Sikai's drawer, every module and its lessons in order (decision 0449). */
export const Route = createFileRoute("/_sikai/dev/learn/")({
	loader: async ({ context }) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const { sikaiCourseQueryOptions, sikaiProgressQueryOptions } = await import("@/features/sikai/queries");
		// The cards the learner marked read, for the drawer and "Continue" (none signed out, without a call).
		await Promise.all([
			ensureQuery(context.queryClient, sikaiCourseQueryOptions()),
			ensureQuery(context.queryClient, sikaiProgressQueryOptions(context.session?.user.id ?? null)),
		]);
	},
	head: () => ({ meta: [{ title: sikaiTitle(m.sikai_course_title()) }] }),
	component: CoursePage,
});
