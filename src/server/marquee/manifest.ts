import "@tanstack/react-start/server-only";
import { MARQUEE_NAME } from "@/features/marquee/lib/brand";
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
		theme: "#08080a",
		icons: "/marquee",
	});
