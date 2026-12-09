/**
 * Preload links for the font files needed on first paint.
 *
 * The `?url` imports resolve to the same hashed asset that the stylesheets reference,
 * so the browser reuses the preloaded response instead of fetching twice. Other
 * unicode-range subsets (latin-ext, cyrillic, ...) still load on demand.
 */
import interLatin from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url";
import type { Locale } from "@/paraglide/runtime";
import notoDevanagari from "@/styles/fonts/noto-sans-devanagari-wght400-800.woff2?url";

type PreloadLink = {
	rel: "preload";
	href: string;
	as: "font";
	type: "font/woff2";
	crossOrigin: "anonymous";
};

/** One font file's preload link. */
export const fontPreload = (href: string): PreloadLink => ({
	rel: "preload",
	href,
	as: "font",
	type: "font/woff2",
	// Fonts are always fetched in CORS mode, so the preload must match or it is discarded.
	crossOrigin: "anonymous",
});

/**
 * Font preloads for a page in `locale`. English pages preload `latin`: Inter, or a
 * product's display face and Inter (each product's `fonts.ts`). Nepali pages preload
 * only Noto Sans Devanagari, the face of the LCP text on every Nepali page (decision
 * 0434); their display and Latin faces load from the stylesheets, behind metric-matched
 * fallbacks.
 *
 * Production only: in dev, Vite injects extra copies of the stylesheet, so the
 * browser re-requests the font instead of reusing the preload and warns about it.
 */
export const fontPreloads = (locale: Locale, latin: readonly string[] = [interLatin]): PreloadLink[] => {
	if (import.meta.env.DEV) return [];
	return locale === "ne" ? [fontPreload(notoDevanagari)] : latin.map(fontPreload);
};
