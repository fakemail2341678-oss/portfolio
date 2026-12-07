import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { ReferencePage } from "@/features/learn/components/reference-page";
import { LEARN_SEARCH_DEFAULTS, learnSearchSchema } from "@/features/learn/search";
import { staticCrumb } from "@/lib/breadcrumbs";
import { ensureQuery } from "@/lib/query";
import { privateHead } from "@/lib/seo";
import { m } from "@/paraglide/messages";

/** /dev/learn/reference: every shared export, by folder or by search (decision 0316). */
export const Route = createFileRoute("/dev/learn/reference")({
	validateSearch: learnSearchSchema,
	search: { middlewares: [stripSearchParams(LEARN_SEARCH_DEFAULTS)] },
	loaderDeps: ({ search }) => search,
	loader: async ({ context: { queryClient }, deps }) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const { learnReferenceQueryOptions, learnSearchQueryOptions } = await import("@/features/learn/queries");
		await Promise.all([
			ensureQuery(queryClient, learnReferenceQueryOptions(deps.area)),
			deps.q ? ensureQuery(queryClient, learnSearchQueryOptions(deps.q)) : undefined,
		]);
	},
	staticData: { breadcrumb: staticCrumb(m.learn_reference_title) },
	head: () => privateHead(m.learn_reference_title()),
	component: ReferencePage,
});
