import "@tanstack/react-start/server-only";
import { CHAAL_BRAND, CHAAL_NAME } from "@/features/chaal/lib/brand";
import { CHAAL_BASE } from "@/features/chaal/links";
import { manifestThemeColor } from "@/lib/section-brand";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";
import { productManifest } from "@/server/seo/manifest";

/**
 * Chaal's web app manifest in one language (/app/chaal/manifest.webmanifest and the /ne
 * one; the `_chaal` layout links it): installed, it opens on Chaal's home and stays inside
 * /app/chaal. Colours: the light theme's paper and ink (Chaal follows the device; a
 * manifest has one pair).
 */
export const chaalManifest = (locale: Locale) =>
	productManifest(locale, {
		base: CHAAL_BASE,
		name: CHAAL_NAME,
		description: m.chaal_description({}, { locale }),
		background: "#f3f2ee",
		theme: manifestThemeColor(CHAAL_BRAND),
		icons: "/chaal",
		shortcuts: [
			{ name: m.chaal_nav_play({}, { locale }), url: `${CHAAL_BASE}/play` },
			{ name: m.chaal_nav_puzzles({}, { locale }), url: `${CHAAL_BASE}/puzzles` },
			{ name: m.chaal_nav_analysis({}, { locale }), url: `${CHAAL_BASE}/analysis` },
		],
		// portfolio:start
		// Its screens from the portfolio's case study (decision 0342), in this language.
		screenshots: [
			{
				src: `/portfolio/screens/chaal-home/${locale}-light-1440.webp`,
				label: m.chaal_manifest_screen_home({}, { locale }),
			},
			{
				src: `/portfolio/screens/chaal-puzzle/${locale}-light-1440.webp`,
				label: m.chaal_manifest_screen_puzzle({}, { locale }),
			},
			{
				src: `/portfolio/screens/chaal-analysis/${locale}-light-1440.webp`,
				label: m.chaal_manifest_screen_analysis({}, { locale }),
			},
		],
		// portfolio:end
	});
