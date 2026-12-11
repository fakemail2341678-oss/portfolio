import type { AccentPreference, ThemePreference } from "@/lib/stores/preferences";

/**
 * A section that is its own product (Taskline, decision 0208) brands the whole
 * document, not just its frame:
 *
 *   staticData: { brand: TASKLINE_BRAND }
 *
 * The root then puts the section's id on `<html data-section>` and its accent on
 * `<html data-accent>` (so dialogs and menus, which portal to <body>, and the tokens
 * derived from `--primary` match it), resolves the theme with its default scheme,
 * and links the section's icons and manifest instead of the app's.
 */
export type SectionBrand = {
	/** Rendered as `<html data-section>`, so the section's stylesheet can scope itself to the whole document. */
	id: string;
	/** The section's accent, whatever accent the visitor picked for the admin area. */
	accent: AccentPreference;
	/**
	 * Its favicons and touch icon (the root's head links them in place of the app's). Plain data, not a
	 * function: an installable section's worker saves them too, so a page shown offline has its icon.
	 */
	icons: ReadonlyArray<HeadLink>;
	/** Its other links, read at render time: its manifest, in the page's language. */
	links: () => HeadLink[];
	/** What "system" means here; an explicit Light or Dark still wins (decision 0232). */
	defaultScheme?: "dark";
	/** The browser UI's colours, when the section's ground isn't Graphite's. */
	themeColors?: ThemeColors;
};

/** A `<link>` in the document's head. */
export type HeadLink = { rel: string; href: string; type?: string; sizes?: string };

/**
 * The app's own icons, on every page whose section brings none (the portfolio, /apps, the admin):
 * SVG for modern browsers, ICO for the rest, PNG for iOS; the manifest has the app icons.
 */
export const APP_ICONS: ReadonlyArray<HeadLink> = [
	{ rel: "icon", href: "/favicon.ico", sizes: "32x32" },
	{ rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
	{ rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
];

/** The browser UI's colour in each scheme (`<meta name="theme-color">`, and a manifest's `theme_color`). */
export type ThemeColors = { light: string; dark: string };

/**
 * The browser UI's colours outside every section that sets its own: Graphite's
 * --background in each theme (oklch(0.995 0.0015 265) and oklch(0.165 0.005 265) in app.css).
 */
export const APP_THEME_COLORS: ThemeColors = { light: "#fdfdfe", dark: "#0d0e11" };

/**
 * The colour a manifest's `theme_color` takes, so an installed window opens in the colour
 * its pages then set (decision 0468): the section's colour in its default scheme, light
 * unless the section is dark by default.
 */
export const manifestThemeColor = (
	brand: { themeColors?: ThemeColors | undefined; defaultScheme?: "dark" | undefined } = {},
): string => (brand.themeColors ?? APP_THEME_COLORS)[brand.defaultScheme ?? "light"];

declare module "@tanstack/react-router" {
	interface StaticDataRouteOption {
		/** This section's brand: accent, icons and manifest. */
		brand?: SectionBrand;
		/** A section with no brand whose ground isn't Graphite's (the portfolio): the browser UI's colours. */
		themeColors?: ThemeColors;
		/** A section installed as an app of its own without a brand (/apps): its manifest's unlocalized path, linked in place of the app's (0468). */
		manifest?: string;
		/** An installable section's service worker: its unlocalized path (`/app/kharcha/sw.js`), registered once the page is idle (0470). */
		worker?: string;
	}
}

type Match = {
	staticData: {
		brand?: SectionBrand | undefined;
		themeColors?: ThemeColors | undefined;
		manifest?: string | undefined;
		worker?: string | undefined;
	};
};

/** A section's head links in place of the app's: its icons, then its manifest. Undefined without a brand. */
export const brandLinks = (brand: SectionBrand | undefined): HeadLink[] | undefined =>
	brand && [...brand.icons, ...brand.links()];

/** The deepest matched section's brand, if any. `matches` is undefined where a head is computed without them (tests). */
export const sectionBrandOf = (matches: ReadonlyArray<Match> | undefined): SectionBrand | undefined => {
	for (const match of [...(matches ?? [])].reverse()) if (match.staticData.brand) return match.staticData.brand;
	return undefined;
};

/** The browser UI's colours of the deepest section that sets them, a brand's or a section's own; undefined means Graphite's. */
export const sectionThemeColorsOf = (matches: ReadonlyArray<Match> | undefined): ThemeColors | undefined => {
	for (const { staticData } of [...(matches ?? [])].reverse()) {
		if (staticData.brand) return staticData.brand.themeColors;
		if (staticData.themeColors) return staticData.themeColors;
	}
	return undefined;
};

/** The manifest the deepest unbranded section links in place of the app's, if any. */
export const sectionManifestOf = (matches: ReadonlyArray<Match> | undefined): string | undefined => {
	for (const match of [...(matches ?? [])].reverse()) if (match.staticData.manifest) return match.staticData.manifest;
	return undefined;
};

/** The service worker of the deepest section that has one (unlocalized), if any. */
export const sectionWorkerOf = (matches: ReadonlyArray<Match> | undefined): string | undefined => {
	for (const match of [...(matches ?? [])].reverse()) if (match.staticData.worker) return match.staticData.worker;
	return undefined;
};

/**
 * The theme in force: the preference, with "system" resolved to the section's default
 * scheme. It's known on the server, so the first byte is right, with nothing to flash.
 */
export const sectionTheme = (
	theme: ThemePreference,
	brand: { defaultScheme?: "dark" | undefined } | undefined,
): ThemePreference => (theme === "system" && brand?.defaultScheme ? brand.defaultScheme : theme);
