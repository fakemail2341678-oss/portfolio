/**
 * Preloads for Chaal's first paint (src/lib/fonts.ts): in English the display face and
 * Inter, in Nepali only Noto Sans Devanagari, the face of the LCP text (decision 0434).
 * Mukta 800 sets the clocks, headings and wordmark (decision 0258): Latin 21 kB, under the
 * bundle check's 150 kB budget; its Devanagari file loads from chaal.css. The `_chaal`
 * layout adds these to its head.
 */
import muktaLatin from "@fontsource/mukta/files/mukta-latin-800-normal.woff2?url";
import interLatin from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url";
import { fontPreloads } from "@/lib/fonts";
import type { Locale } from "@/paraglide/runtime";

export const chaalFontPreloads = (locale: Locale) => fontPreloads(locale, [muktaLatin, interLatin]);
