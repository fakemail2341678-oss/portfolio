import type { SectionBrand } from "@/lib/section-brand";
import sikaiIcon from "./sikai-icon.svg?url";

/** The course's name: a brand, the same in both languages (the label adds "सिकाइ", "learning"). */
export const SIKAI_NAME = "Sikai";

/** Title template inside Sikai: "Page · Sikai". */
export const sikaiTitle = (page?: string): string => (page ? `${page} · ${SIKAI_NAME}` : SIKAI_NAME);

/**
 * On the `_sikai` layout (decision 0449): the root puts `data-section="sikai"` on <html>, which
 * scopes the card catalogue (src/styles/sikai.css), colours the browser's UI like the cabinet's
 * steel, and links this icon. The accent is never seen: Sikai's stylesheet redefines `--primary`
 * (brass) in both themes. No manifest: a dev-only course is never installed.
 */
export const SIKAI_BRAND: SectionBrand = {
	id: "sikai",
	accent: "amber",
	themeColors: { light: "#385b50", dark: "#19372e" },
	icons: [{ rel: "icon", type: "image/svg+xml", href: sikaiIcon }],
	links: () => [],
};
