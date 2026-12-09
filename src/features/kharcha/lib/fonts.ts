/**
 * Preloads for Kharcha's first paint (src/lib/fonts.ts): in English the display face and
 * Inter, in Nepali only Noto Sans Devanagari, the face of the LCP text (decision 0434).
 * Laila 700 sets the titles, the wordmark and hero amounts (decision 0281): Latin 18.9 kB,
 * under the bundle check's 150 kB budget; its Devanagari file loads from kharcha.css. The
 * `_kharcha` layout adds these to its head.
 */
import lailaLatin from "@fontsource/laila/files/laila-latin-700-normal.woff2?url";
import interLatin from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url";
import { fontPreloads } from "@/lib/fonts";
import type { Locale } from "@/paraglide/runtime";

export const kharchaFontPreloads = (locale: Locale) => fontPreloads(locale, [lailaLatin, interLatin]);
