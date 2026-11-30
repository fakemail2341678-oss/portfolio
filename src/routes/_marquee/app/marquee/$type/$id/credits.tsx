import { createFileRoute, notFound } from "@tanstack/react-router";
import { titleRouteParams } from "@/features/marquee/search";
import { MarqueeCreditsPage } from "@/features/marquee/title/components/marquee-credits-page";
import { marqueeContentHead } from "@/features/marquee/title/head";
import { getLocale } from "@/paraglide/runtime";

/** /app/marquee/movie/550-fight-club/credits: the full cast and crew, by department (PLAN Task 63). Indexable. */
export const Route = createFileRoute("/_marquee/app/marquee/$type/$id/credits")({
	loader: async ({ context, params }) => {
		const parsed = titleRouteParams(params);
		if (!parsed) throw notFound();
		const { loadCreditsPage } = await import("@/features/marquee/title/load");
		return loadCreditsPage(context.queryClient, getLocale(), parsed);
	},
	head: ({ loaderData }) => marqueeContentHead(loaderData),
	component: MarqueeCreditsPage,
});
