import "@tanstack/react-start/server-only";
import { KHARCHA_BRAND, KHARCHA_NAME } from "@/features/kharcha/lib/brand";
import { manifestThemeColor } from "@/lib/section-brand";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";
import { productManifest } from "@/server/seo/manifest";

/**
 * Kharcha's web app manifest in one language (/app/kharcha/manifest.webmanifest and
 * the /ne one; the `_kharcha` layout links it, decision 0282): installed, it opens on
 * Kharcha's Home and stays inside /app/kharcha. Colours: the light theme's
 * ground (--kh-ground) and the bookcloth red its pages give the browser's frame (decision 0468).
 */
export const kharchaManifest = (locale: Locale) =>
	productManifest(locale, {
		base: "/app/kharcha",
		name: KHARCHA_NAME,
		description: m.kharcha_landing_description({}, { locale }),
		start: "/app/kharcha/home",
		background: "#f5f6f9",
		theme: manifestThemeColor(KHARCHA_BRAND),
		icons: "/kharcha",
		shortcuts: [
			{ name: m.kharcha_nav_home({}, { locale }), url: "/app/kharcha/home" },
			{ name: m.kharcha_nav_spend({}, { locale }), url: "/app/kharcha/spend" },
			{ name: m.kharcha_nav_people({}, { locale }), url: "/app/kharcha/people" },
		],
		// portfolio:start
		// Its screens from the portfolio's case study (decision 0342), in this language, wide and phone-sized (0469).
		screenshots: [
			{
				wide: `/portfolio/screens/kharcha-thread/${locale}-light-1440.webp`,
				narrow: `/portfolio/screens/kharcha-thread/${locale}-light-narrow.webp`,
				label: m.kharcha_manifest_screen_thread({}, { locale }),
			},
			{
				wide: `/portfolio/screens/kharcha-expense/${locale}-light-1440.webp`,
				narrow: `/portfolio/screens/kharcha-expense/${locale}-light-narrow.webp`,
				label: m.kharcha_manifest_screen_expense({}, { locale }),
			},
			{
				wide: `/portfolio/screens/kharcha-spend/${locale}-light-1440.webp`,
				narrow: `/portfolio/screens/kharcha-spend/${locale}-light-narrow.webp`,
				label: m.kharcha_manifest_screen_spend({}, { locale }),
			},
		],
		// portfolio:end
	});
