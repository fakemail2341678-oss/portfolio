/**
 * Preloads for the portfolio's first paint (src/lib/fonts.ts): the hero name is Eczar
 * and the sentence under it, the LCP text, is Inter, so English pages preload those two
 * (Eczar Latin 25.8 kB). Nepali pages preload only Noto Sans Devanagari, the face of
 * their LCP text (decision 0434); Eczar's Devanagari file loads from himal.css. The
 * `_site` layout adds these to its head.
 */
import eczarLatin from "@fontsource-variable/eczar/files/eczar-latin-wght-normal.woff2?url";
import interLatin from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url";
import { fontPreloads } from "@/lib/fonts";
import type { Locale } from "@/paraglide/runtime";

export const portfolioFontPreloads = (locale: Locale) => fontPreloads(locale, [eczarLatin, interLatin]);
