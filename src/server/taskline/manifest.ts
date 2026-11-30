import "@tanstack/react-start/server-only";
import { TASKLINE_NAME } from "@/features/taskline/lib/brand";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";
import { productManifest } from "@/server/seo/manifest";

/**
 * Taskline's web app manifest in one language (/app/taskline/manifest.webmanifest and
 * the /ne one; the `_taskline` layout links it, decision 0208): installed, it opens on
 * Taskline's Home and stays inside /app/taskline. Colours: the light theme's
 * background and the emerald accent of the icon tile.
 */
export const tasklineManifest = (locale: Locale) =>
	productManifest(locale, {
		base: "/app/taskline",
		name: TASKLINE_NAME,
		description: m.taskline_landing_description({}, { locale }),
		start: "/app/taskline/home",
		background: "#fdfdfe",
		theme: "#0b7a5a",
		icons: "/taskline",
	});
