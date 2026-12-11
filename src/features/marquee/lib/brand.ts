import type { SectionBrand } from "@/lib/section-brand";
import { NOINDEX, type SeoImage } from "@/lib/seo";
import { m } from "@/paraglide/messages";
import { getLocale, localizeHref } from "@/paraglide/runtime";

/** The product's name in both languages: a brand, not a message (like Taskline's, decision 0208). */
export const MARQUEE_NAME = "Marquee";

/** Title template inside Marquee: "Page · Marquee". */
export const marqueeTitle = (page?: string): string => (page ? `${page} · ${MARQUEE_NAME}` : MARQUEE_NAME);

/**
 * Marquee's social card (decision 0349): public/marquee/og/<locale>.png, 1200 × 630, its name and
 * what it is in the page's language. For the pages TMDB gives no picture: the home, the hubs,
 * Discover, About, and a title without a backdrop.
 */
export const marqueeOgImage = (): SeoImage => ({
	url: `/marquee/og/${getLocale() === "ne" ? "ne" : "en"}.png`,
	width: 1200,
	height: 630,
	alt: m.marquee_og_card_alt({ name: MARQUEE_NAME }),
});

/** A private Marquee page's head: its title and noindex (watch, library, sign-in and the rest). */
export const marqueeHead = (page?: string) => ({ meta: [{ title: marqueeTitle(page) }, NOINDEX] });

/**
 * On the `_marquee` layout (decision 0232): the root puts `data-section="marquee"` on
 * <html>, which scopes "Masking" (src/styles/marquee.css), resolves "system" to dark,
 * colours the browser's UI like the masks, and links these icons and the manifest.
 * The accent is never seen: Marquee's stylesheet redefines `--primary` in both themes.
 */
export const MARQUEE_BRAND: SectionBrand = {
	id: "marquee",
	accent: "amber",
	defaultScheme: "dark",
	themeColors: { light: "#d9d6ce", dark: "#08080a" },
	icons: [
		{ rel: "icon", type: "image/svg+xml", href: "/marquee/icon.svg" },
		{ rel: "icon", type: "image/png", sizes: "32x32", href: "/marquee/favicon-32.png" },
		{ rel: "apple-touch-icon", href: "/marquee/apple-touch-icon.png" },
	],
	links: () => [{ rel: "manifest", href: localizeHref("/app/marquee/manifest.webmanifest") }],
};
