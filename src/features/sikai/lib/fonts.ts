/**
 * Preloads for Sikai's first paint (src/lib/fonts.ts): in English Martel Sans at 400 (the
 * reading column) and 800 (titles and the label), in Nepali only Noto Sans Devanagari as on
 * every Nepali page (decision 0434); Martel's Devanagari loads from sikai.css behind its
 * metric-matched fallback. The `_sikai` layout adds these to its head.
 */

import martelLatin400 from "@fontsource/martel-sans/files/martel-sans-latin-400-normal.woff2?url";
import martelLatin800 from "@fontsource/martel-sans/files/martel-sans-latin-800-normal.woff2?url";
import { fontPreloads } from "@/lib/fonts";
import type { Locale } from "@/paraglide/runtime";

export const sikaiFontPreloads = (locale: Locale) => fontPreloads(locale, [martelLatin400, martelLatin800]);
