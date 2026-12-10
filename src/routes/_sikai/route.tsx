import { createFileRoute, notFound, rootRouteId } from "@tanstack/react-router";
import { SikaiNotFound, SikaiSection } from "@/features/sikai/components/sikai-frame";
import { SIKAI_BRAND, sikaiTitle } from "@/features/sikai/lib/brand";
import { sikaiFontPreloads } from "@/features/sikai/lib/fonts";
import { DEV_ROUTES } from "@/lib/dev-routes";
import { NOINDEX } from "@/lib/seo";
import { loadStylesheet, stylesheetLink } from "@/lib/stylesheet";
import { getLocale } from "@/paraglide/runtime";
import sikaiCss from "@/styles/sikai.css?url";

/**
 * Sikai at /dev/learn (docs/guides/sikai.md, decision 0449): the course, an app of its own outside
 * the /dev shell, with its brand (the steel on <html>, its icon), its look, the card catalogue
 * (src/styles/sikai.css), and its frame. Dev-only like every /dev page, and never indexed.
 * docs/course/lessons/how-this-course-works.md shows the guard below, line by line.
 */
export const Route = createFileRoute("/_sikai")({
	// learn:start guard
	beforeLoad: () => {
		if (!DEV_ROUTES) throw notFound({ routeId: rootRouteId });
	},
	staticData: DEV_ROUTES ? { brand: SIKAI_BRAND } : {},
	loader: () => loadStylesheet(sikaiCss),
	head: () => ({
		meta: [{ title: sikaiTitle() }, NOINDEX],
		links: DEV_ROUTES ? [stylesheetLink(sikaiCss), ...sikaiFontPreloads(getLocale())] : [],
	}),
	// learn:end guard
	// A layout's notFoundComponent replaces the layout, so it brings the frame itself.
	notFoundComponent: SikaiNotFound,
	component: SikaiSection,
});
