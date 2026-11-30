import { createFileRoute, notFound } from "@tanstack/react-router";
import { curatedParamSchema } from "@/features/marquee/search";
import { MarqueeCuratedPage } from "@/features/marquee/title/components/marquee-collection-page";
import { marqueeContentHead } from "@/features/marquee/title/head";
import { getLocale } from "@/paraglide/runtime";

/** /app/marquee/c/best-of-2024: a collection the admin put together (PLAN Task 69). Indexable. */
export const Route = createFileRoute("/_marquee/app/marquee/c/$slug")({
	loader: async ({ context, params }) => {
		const parsed = curatedParamSchema.safeParse(params);
		if (!parsed.success) throw notFound();
		const { loadCuratedPage } = await import("@/features/marquee/title/load");
		return loadCuratedPage(context.queryClient, getLocale(), parsed.data.slug);
	},
	head: ({ loaderData }) => marqueeContentHead(loaderData),
	component: MarqueeCuratedPage,
});
