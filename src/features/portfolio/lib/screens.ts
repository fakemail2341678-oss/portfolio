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

/** A screen's `src` (the largest file) and `srcSet` in one language and theme. */
export function screenSource(screen: PortfolioScreen, locale: string, theme: ScreenTheme) {
	return {
		src: screenFile(screen, locale, theme, SCREEN_SIZE.width),
		srcSet: SCREEN_WIDTHS.map((width) => `${screenFile(screen, locale, theme, width)} ${width}w`).join(", "),
	};
}
