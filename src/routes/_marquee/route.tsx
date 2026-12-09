import { createFileRoute } from "@tanstack/react-router";
import { MARQUEE_BRAND, marqueeTitle } from "@/features/marquee/lib/brand";
import { marqueeFontPreloads } from "@/features/marquee/lib/fonts";
import { MarqueeNotFound, MarqueeSection } from "@/features/marquee/shell/components/section";
import { NOINDEX } from "@/lib/seo";
import { loadStylesheet, stylesheetLink } from "@/lib/stylesheet";
import { getLocale } from "@/paraglide/runtime";
import marqueeCss from "@/styles/marquee.css?url";

/**
 * Marquee at /app/marquee (docs/guides/marquee.md, decisions 0228 and 0232): a product of its
 * own. Its brand ("Masking" on <html>, dark by default, its icons and manifest), its
 * title suffix, its fonts, and noindex for every page that doesn't say otherwise
 * with seo(). Every page is in its frame; a 404 brings the frame itself.
 */
export const Route = createFileRoute("/_marquee")({
	// `ads`: the consent banner asks about ads here (decision 0301); useMarqueeAds says on which pages.
	staticData: { brand: MARQUEE_BRAND, ads: true },
	// The admin's banner (decision 0237) and a guest's, which names the day their progress is
	// deleted (decision 0236): read here, so both render whole. None of these can fail the page.
	loader: async ({ context }) => {
		const [{ marqueeAdsQueryOptions, marqueeBannerQueryOptions }, { ensureQuery }] = await Promise.all([
			import("@/features/marquee/queries"),
			import("@/lib/query"),
		]);
		// A session's profile (the account menu), what it saved (every My List and ♥ button, decision 0240)
		// and its alerts (the bell, decision 0241).
		const viewer = async () => {
			if (!context.session) return;
			const [{ marqueeSavedQueryOptions, marqueeViewerQueryOptions }, { marqueeInboxQueryOptions }] = await Promise.all(
				[import("@/features/marquee/library/queries"), import("@/features/marquee/schedule/queries")],
			);
			await Promise.all([
				ensureQuery(context.queryClient, marqueeViewerQueryOptions()).catch(() => undefined),
				ensureQuery(context.queryClient, marqueeSavedQueryOptions()).catch(() => undefined),
				ensureQuery(context.queryClient, marqueeInboxQueryOptions(getLocale())).catch(() => undefined),
			]);
		};
		// The ads' switch (decision 0347), so the first paint and the consent banner know it.
		await Promise.all([
			ensureQuery(context.queryClient, marqueeBannerQueryOptions()).catch(() => undefined),
			ensureQuery(context.queryClient, marqueeAdsQueryOptions()).catch(() => undefined),
			viewer(),
			// "Masking" is its own file (decision 0433): a client-side visit waits for it.
			loadStylesheet(marqueeCss),
		]);
	},
	head: () => ({
		meta: [{ title: marqueeTitle() }, NOINDEX],
		links: [stylesheetLink(marqueeCss), ...marqueeFontPreloads(getLocale())],
	}),
	notFoundComponent: MarqueeNotFound,
	component: MarqueeSection,
});
