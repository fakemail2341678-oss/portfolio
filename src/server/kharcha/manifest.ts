import "@tanstack/react-start/server-only";
import { KHARCHA_NAME } from "@/features/kharcha/lib/brand";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";
import { productManifest } from "@/server/seo/manifest";

/**
 * Kharcha's web app manifest in one language (/app/kharcha/manifest.webmanifest and
 * the /ne one; the `_kharcha` layout links it, decision 0282): installed, it opens on
 * Kharcha's Home and stays inside /app/kharcha. Colours: the light theme's
 * background and the bookcloth red of the icon tile.
 */
export const kharchaManifest = (locale: Locale) =>
	productManifest(locale, {
		base: "/app/kharcha",
		name: KHARCHA_NAME,
		description: m.kharcha_landing_description({}, { locale }),
		start: "/app/kharcha/home",
		background: "#ffffff",
		theme: "#9e1f1a",
		icons: "/kharcha",
	});
