import { createFileRoute, notFound } from "@tanstack/react-router";
import { idParamSchema } from "@/features/marquee/search";
import { MarqueePersonPage } from "@/features/marquee/title/components/marquee-person-page";
import { marqueeContentHead } from "@/features/marquee/title/head";
import { getLocale } from "@/paraglide/runtime";

/** /app/marquee/person/287: a person's biography, what they're known for and their filmography (PLAN Task 63). Indexable. */
export const Route = createFileRoute("/_marquee/app/marquee/person/$id")({
	loader: async ({ context, params }) => {
		const parsed = idParamSchema.safeParse(params);
		if (!parsed.success) throw notFound();
		const { loadPersonPage } = await import("@/features/marquee/title/load");
		return loadPersonPage(context.queryClient, getLocale(), parsed.data.id);
	},
	head: ({ loaderData }) => marqueeContentHead(loaderData),
	component: MarqueePersonPage,
});
