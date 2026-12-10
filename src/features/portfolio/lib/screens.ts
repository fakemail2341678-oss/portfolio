import type { PortfolioScreen } from "../constants";

/**
 * The products' screenshots (decision 0342). `pnpm portfolio:screens` takes
 * each screen in PORTFOLIO_SCREENS from a production build of the products,
 * in both languages and both themes, at 1440 × 960 (the 3:2 of the case
 * study's frame), and saves it as WebP at two widths:
 * public/portfolio/screens/<id>/<locale>-<theme>-<width>.webp.
 */

/** The size the screens are taken at: a laptop's window, 3:2 like `MountainFrame`'s landscape. */
export const SCREEN_SIZE = { width: 1440, height: 960 } as const;

/** The widths saved, smallest first; the last is the size taken. */
export const SCREEN_WIDTHS = [720, 1440] as const;

/** The two themes each screen is taken in. */
export const SCREEN_THEMES = ["light", "dark"] as const;
export type ScreenTheme = (typeof SCREEN_THEMES)[number];

/** One file's public path. */
export const screenFile = (screen: PortfolioScreen, locale: string, theme: ScreenTheme, width: number) =>
	`/portfolio/screens/${screen}/${locale}-${theme}-${width}.webp`;

/**
 * The phone-sized take of each screen, which only the web app manifests list (decision 0469):
 * a phone's viewport at twice its pixels, saved once at the size taken (780 × 1688).
 */
export const NARROW_SCREEN = { width: 390, height: 844, scale: 2 } as const;

/** A phone-sized file's public path. */
export const narrowScreenFile = (screen: PortfolioScreen, locale: string, theme: ScreenTheme) =>
	`/portfolio/screens/${screen}/${locale}-${theme}-narrow.webp`;

/** A screen's `src` (the largest file) and `srcSet` in one language and theme. */
export function screenSource(screen: PortfolioScreen, locale: string, theme: ScreenTheme) {
	return {
		src: screenFile(screen, locale, theme, SCREEN_SIZE.width),
		srcSet: SCREEN_WIDTHS.map((width) => `${screenFile(screen, locale, theme, width)} ${width}w`).join(", "),
	};
}
