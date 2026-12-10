import { createFileRoute, Outlet } from "@tanstack/react-router";
import { PortfolioNotFound } from "@/features/portfolio/components/chrome/portfolio-not-found-page";
import { PortfolioShell } from "@/features/portfolio/components/chrome/portfolio-shell";
import { PORTFOLIO_THEME_COLORS } from "@/features/portfolio/constants";
import { portfolioFontPreloads } from "@/features/portfolio/lib/fonts";
import { portfolioSpeculationRules } from "@/features/portfolio/lib/prerender";
import { staticCrumb } from "@/lib/breadcrumbs";
import { ensureQuery } from "@/lib/query";
import { NOINDEX } from "@/lib/seo";
import { loadStylesheet, stylesheetLink } from "@/lib/stylesheet";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import himalCss from "@/styles/himal.css?url";

/**
 * The portfolio at `/` (docs/guides/portfolio.md): a pathless layout with its own
 * header and footer, its design tokens scoped under `.himal`
 * (src/styles/himal.css). Its content comes from the database through
 * public server functions (decision 0176). Its pages never read the session,
 * so the root skips looking it up (`staticData.session: "skip"`, decision 0161).
 */
export const Route = createFileRoute("/_site")({
	// The header and footer need the owner's name, email and links on every page.
	loader: async ({ context }) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const { profileQueryOptions } = await import("@/features/portfolio/queries");
		// Himal's design is its own file (decision 0433): a client-side visit waits for it.
		await Promise.all([ensureQuery(context.queryClient, profileQueryOptions()), loadStylesheet(himalCss)]);
	},
	// The browser's frame takes Himal's ground, not Graphite's (decision 0468).
	staticData: {
		session: "skip",
		breadcrumb: staticCrumb(m.portfolio_section_label),
		themeColors: PORTFOLIO_THEME_COLORS,
	},
	// noindex is only the fallback (a 404 inside the section): every page's own seo() overrides it.
	// The language switch is prerendered as the visitor reaches for it (Chromium, decision 0382).
	head: () => ({
		meta: [NOINDEX],
		links: [stylesheetLink(himalCss), ...portfolioFontPreloads(getLocale())],
		scripts: [portfolioSpeculationRules()],
	}),
	// A layout's notFoundComponent replaces the layout, so it brings the shell itself.
	notFoundComponent: () => (
		<PortfolioShell>
			<PortfolioNotFound />
		</PortfolioShell>
	),
	component: () => (
		<PortfolioShell>
			<Outlet />
		</PortfolioShell>
	),
});
