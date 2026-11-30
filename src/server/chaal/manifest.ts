import "@tanstack/react-start/server-only";
import { CHAAL_NAME } from "@/features/chaal/lib/brand";
import { CHAAL_BASE } from "@/features/chaal/links";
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
		theme: "#f3f2ee",
		icons: "/chaal",
	});
