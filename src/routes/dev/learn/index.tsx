import { createFileRoute } from "@tanstack/react-router";
import { LearnPage } from "@/features/learn/components/learn-page";
import { ensureQuery } from "@/lib/query";
import { privateHead } from "@/lib/seo";
import { m } from "@/paraglide/messages";

/** /dev/learn: the path through the repository (decision 0316). */
export const Route = createFileRoute("/dev/learn/")({
	loader: async ({ context }) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const { learnPathQueryOptions } = await import("@/features/learn/queries");
		await ensureQuery(context.queryClient, learnPathQueryOptions());
	},
	head: () => privateHead(m.learn_title()),
	component: LearnPage,
});
