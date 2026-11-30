import { createFileRoute } from "@tanstack/react-router";
import { chaalPageHead } from "@/features/chaal/head";
import { ChaalHome } from "@/features/chaal/home/components/chaal-home-page";
import { CHAAL_NAME } from "@/features/chaal/lib/brand";
import { CHAAL_PATHS } from "@/features/chaal/links";
import { m } from "@/paraglide/messages";

/**
 * /app/chaal: Chaal's home (PLAN Tasks 73, 84 and 119). Indexable. The layout's loader read the
 * status; this one the curated sections, the puzzle of the day and the TV's games.
 */
export const Route = createFileRoute("/_chaal/app/chaal/")({
	// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
	loader: async ({ context }) => (await import("@/features/chaal/home/load")).loadHomePage(context.queryClient),
	head: () => chaalPageHead(CHAAL_PATHS.home, m.chaal_home_title(), m.chaal_description(), CHAAL_NAME),
	component: ChaalHome,
});
