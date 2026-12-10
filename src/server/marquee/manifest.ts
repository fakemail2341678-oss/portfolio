import "@tanstack/react-start/server-only";
import { MARQUEE_BRAND, MARQUEE_NAME } from "@/features/marquee/lib/brand";
import { manifestThemeColor } from "@/lib/section-brand";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";
import { productManifest } from "@/server/seo/manifest";

/**
 * Marquee's web app manifest in one language (/app/marquee/manifest.webmanifest and the
 * /ne one; the `_marquee` layout links it): installed, it opens on Marquee's home and
 * stays inside /app/marquee. Colours: the dark theme's ground and mask, Marquee's default
 * scheme (decision 0232).
 */
export const marqueeManifest = (locale: Locale) =>
	productManifest(locale, {
		base: "/app/marquee",
		name: MARQUEE_NAME,
		description: m.marquee_description({}, { locale }),
		background: "#101013",
		theme: manifestThemeColor(MARQUEE_BRAND),
		icons: "/marquee",
		shortcuts: [
			{ name: m.marquee_nav_search({}, { locale }), url: "/app/marquee/search" },
			{ name: m.marquee_nav_discover({}, { locale }), url: "/app/marquee/discover" },
		],
		// portfolio:start
		// Its screens from the portfolio's case study (decision 0342), in this language, wide and phone-sized (0469).
		screenshots: [
			{
				wide: `/portfolio/screens/marquee-home/${locale}-dark-1440.webp`,
				narrow: `/portfolio/screens/marquee-home/${locale}-dark-narrow.webp`,
				label: m.marquee_manifest_screen_home({}, { locale }),
			},
			{
				wide: `/portfolio/screens/marquee-title/${locale}-dark-1440.webp`,
				narrow: `/portfolio/screens/marquee-title/${locale}-dark-narrow.webp`,
				label: m.marquee_manifest_screen_title({}, { locale }),
			},
			{
				wide: `/portfolio/screens/marquee-search/${locale}-dark-1440.webp`,
				narrow: `/portfolio/screens/marquee-search/${locale}-dark-narrow.webp`,
				label: m.marquee_manifest_screen_search({}, { locale }),
			},
		],
		// portfolio:end
	});
