import "@tanstack/react-start/server-only";
import { TASKLINE_BRAND, TASKLINE_NAME } from "@/features/taskline/lib/brand";
import { manifestThemeColor } from "@/lib/section-brand";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";
import { productManifest } from "@/server/seo/manifest";

/**
 * Taskline's web app manifest in one language (/app/taskline/manifest.webmanifest and
 * the /ne one; the `_taskline` layout links it, decision 0208): installed, it opens on
 * Taskline's Home and stays inside /app/taskline. Colours: the light theme's
 * background, which its pages also give the browser's frame (decision 0468).
 */
export const tasklineManifest = (locale: Locale) =>
	productManifest(locale, {
		base: "/app/taskline",
		name: TASKLINE_NAME,
		description: m.taskline_landing_description({}, { locale }),
		start: "/app/taskline/home",
		background: "#fdfdfe",
		theme: manifestThemeColor(TASKLINE_BRAND),
		icons: "/taskline",
		shortcuts: [
			{ name: m.taskline_nav_home({}, { locale }), url: "/app/taskline/home" },
			{ name: m.taskline_inbox({}, { locale }), url: "/app/taskline/inbox" },
		],
		// portfolio:start
		// Its screens from the portfolio's case study (decision 0342), in this language, wide and phone-sized (0469).
		screenshots: [
			{
				wide: `/portfolio/screens/taskline-board/${locale}-light-1440.webp`,
				narrow: `/portfolio/screens/taskline-board/${locale}-light-narrow.webp`,
				label: m.taskline_manifest_screen_board({}, { locale }),
			},
			{
				wide: `/portfolio/screens/taskline-list/${locale}-light-1440.webp`,
				narrow: `/portfolio/screens/taskline-list/${locale}-light-narrow.webp`,
				label: m.taskline_manifest_screen_list({}, { locale }),
			},
			{
				wide: `/portfolio/screens/taskline-task/${locale}-light-1440.webp`,
				narrow: `/portfolio/screens/taskline-task/${locale}-light-narrow.webp`,
				label: m.taskline_manifest_screen_task({}, { locale }),
			},
		],
		// portfolio:end
	});
