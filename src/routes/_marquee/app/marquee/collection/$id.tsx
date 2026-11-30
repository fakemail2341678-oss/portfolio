import { createFileRoute, notFound } from "@tanstack/react-router";
import { idParamSchema } from "@/features/marquee/search";
import { MarqueeCollectionPage } from "@/features/marquee/title/components/marquee-collection-page";
import { marqueeContentHead } from "@/features/marquee/title/head";
import { getLocale } from "@/paraglide/runtime";

/** /app/marquee/collection/263: a franchise's titles, in release order (PLAN Task 63). Indexable. */
export const Route = createFileRoute("/_marquee/app/marquee/collection/$id")({
	loader: async ({ context, params }) => {
		const parsed = idParamSchema.safeParse(params);
		if (!parsed.success) throw notFound();
		const { loadCollectionPage } = await import("@/features/marquee/title/load");
		return loadCollectionPage(context.queryClient, getLocale(), parsed.data.id);
	},
	head: ({ loaderData }) => marqueeContentHead(loaderData),
	component: MarqueeCollectionPage,
});
