/**
 * Preloads for Marquee's first paint (src/lib/fonts.ts): in English the display face and
 * Inter, in Nepali only Noto Sans Devanagari (decision 0434). Anek's Latin file is the
 * one instance pd-display sets, 700 at 125% wide (19 kB; marquee.css); its Devanagari
 * file and Latin titles on a Nepali page (TMDB's text falls back to English) load from
 * marquee.css. The `_marquee` layout adds these to its head.
 */
import interLatin from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url";
import { fontPreloads } from "@/lib/fonts";
import type { Locale } from "@/paraglide/runtime";
import anekLatin from "@/styles/fonts/anek-latin-700-wdth125.woff2?url";

export const marqueeFontPreloads = (locale: Locale) => fontPreloads(locale, [anekLatin, interLatin]);
