import "@tanstack/react-start/server-only";
import { clientEnv } from "@/lib/env/client";
import { manifestThemeColor } from "@/lib/section-brand";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";
import { productManifest } from "@/server/seo/manifest";

/**
 * The showcase apps' web app manifest in one language (/apps/manifest.webmanifest and the
 * /ne one, answered by src/server/routes/manifest.ts; the `_apps` layout links it, decision
 * 0468): installed, it opens on the gallery and stays inside /apps, a shortcut to each app.
 * The app's icons; Graphite's colours, which the apps' pages use.
 */
export const appsManifest = (locale: Locale) => {
	const color = manifestThemeColor();
	return productManifest(locale, {
		base: "/apps",
		name: `${m.apps_title({}, { locale })} · ${clientEnv.VITE_APP_TITLE}`,
		shortName: m.apps_title({}, { locale }),
		description: m.apps_description({}, { locale }),
		background: color,
		theme: color,
		icons: "",
		svg: "favicon.svg",
		shortcuts: [
			{ name: m.notes_name({}, { locale }), url: "/apps/notes" },
			{ name: m.links_name({}, { locale }), url: "/apps/links" },
			{ name: m.habits_name({}, { locale }), url: "/apps/habits" },
			{ name: m.forms_name({}, { locale }), url: "/apps/forms" },
		],
		// portfolio:start
		// Each app's screen from the portfolio's case studies (decision 0342), in this language, wide and phone-sized (0469).
		screenshots: [
			{
				wide: `/portfolio/screens/notes-list/${locale}-light-1440.webp`,
				narrow: `/portfolio/screens/notes-list/${locale}-light-narrow.webp`,
				label: m.apps_manifest_screen_notes({}, { locale }),
			},
			{
				wide: `/portfolio/screens/links-list/${locale}-light-1440.webp`,
				narrow: `/portfolio/screens/links-list/${locale}-light-narrow.webp`,
				label: m.apps_manifest_screen_links({}, { locale }),
			},
			{
				wide: `/portfolio/screens/habits-overview/${locale}-light-1440.webp`,
				narrow: `/portfolio/screens/habits-overview/${locale}-light-narrow.webp`,
				label: m.apps_manifest_screen_habits({}, { locale }),
			},
			{
				wide: `/portfolio/screens/forms-builder/${locale}-light-1440.webp`,
				narrow: `/portfolio/screens/forms-builder/${locale}-light-narrow.webp`,
				label: m.apps_manifest_screen_forms({}, { locale }),
			},
		],
		// portfolio:end
	});
};
