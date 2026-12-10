import { createFileRoute } from "@tanstack/react-router";
import { CHAAL_BRAND, chaalTitle } from "@/features/chaal/lib/brand";
import { chaalFontPreloads } from "@/features/chaal/lib/fonts";
import { ChaalNotFound, ChaalSection } from "@/features/chaal/shell/components/section";
import { NOINDEX } from "@/lib/seo";
import { loadStylesheet, stylesheetLink } from "@/lib/stylesheet";
import { getLocale } from "@/paraglide/runtime";
import chaalCss from "@/styles/chaal.css?url";

/**
 * Chaal at /app/chaal (docs/guides/chaal.md, decisions 0254, 0258 and 0259): a product of
 * its own. Its brand ("Diagram" on <html>, following the device for light and dark, its
 * icons and manifest), its title suffix, its fonts, and noindex for every page that doesn't
 * say otherwise with seo(). Every page is in its frame; a 404 brings the frame itself.
 */
export const Route = createFileRoute("/_chaal")({
	// Installable: its service worker keeps its shell and the pages it served (decision 0470).
	staticData: { brand: CHAAL_BRAND, worker: "/app/chaal/sw.js" },
	// The status (switches, whether this visitor may connect, the admin's notice) for every page;
	// for a session its Lichess connection (the account button's dot) and preferences (the board's
	// theme), so the first paint is whole. None of these can fail the page.
	loader: async ({ context }) => {
		const [{ chaalConnectionQueryOptions, chaalStatusQueryOptions }, { ensureQuery }] = await Promise.all([
			import("@/features/chaal/queries"),
			import("@/lib/query"),
		]);
		const personal = async () => {
			if (!context.session) return;
			const { chaalPreferencesQueryOptions } = await import("@/features/chaal/settings/queries");
			await Promise.all([
				ensureQuery(context.queryClient, chaalConnectionQueryOptions()).catch(() => undefined),
				ensureQuery(context.queryClient, chaalPreferencesQueryOptions()).catch(() => undefined),
			]);
		};
		// "Diagram" is its own file (decision 0433): a client-side visit waits for it.
		await Promise.all([
			ensureQuery(context.queryClient, chaalStatusQueryOptions()).catch(() => undefined),
			personal(),
			loadStylesheet(chaalCss),
		]);
	},
	head: () => ({
		meta: [{ title: chaalTitle() }, NOINDEX],
		links: [stylesheetLink(chaalCss), ...chaalFontPreloads(getLocale())],
	}),
	notFoundComponent: ChaalNotFound,
	component: ChaalSection,
});
