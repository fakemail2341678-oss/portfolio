import { createFileRoute } from "@tanstack/react-router";
import { MarqueeHome } from "@/features/marquee/home/components/marquee-page";
import { marqueePageHead } from "@/features/marquee/home/head";
import { getLocale } from "@/paraglide/runtime";

/** /app/marquee: Marquee's home, its billboard and rails (PLAN Task 62). Indexable. */
export const Route = createFileRoute("/_marquee/app/marquee/")({
	loader: async ({ context }) => {
		const { loadMarqueePage } = await import("@/features/marquee/home/load");
		return loadMarqueePage(context.queryClient, getLocale(), "home", Boolean(context.session));
	},
	head: () => marqueePageHead("home"),
	component: MarqueeHome,
});
