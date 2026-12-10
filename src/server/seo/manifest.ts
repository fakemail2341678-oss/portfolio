import "@tanstack/react-start/server-only";
import { PORTFOLIO_THEME_COLORS } from "@/features/portfolio/constants"; // @portfolio
import { clientEnv } from "@/lib/env/client";
import { APP_THEME_COLORS, manifestThemeColor, type ThemeColors } from "@/lib/section-brand";
import { m } from "@/paraglide/messages";
import { getTextDirection, type Locale, localizeHref } from "@/paraglide/runtime";

/** A manifest as its route answers it: the app's and each product's (src/server/routes/*-manifest.ts). */
export const manifestResponse = (manifest: object): Response =>
	new Response(JSON.stringify(manifest), {
		headers: {
			"content-type": "application/manifest+json; charset=utf-8",
			"cache-control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
		},
	});

/** A shortcut in an installed app's menu (a long press on its icon): its name in the manifest's language, and an unlocalized path. */
export type ManifestShortcut = { name: string; url: string };

/**
 * A screenshot the install dialog shows: one of the portfolio's screens (decision 0342) as its
 * 1440 × 960 WebP (`wide`) and its phone-sized 780 × 1688 one (`narrow`, decision 0469), and
 * what it shows. The paths are written out: a product never imports the portfolio, whose
 * `screenFile` and `narrowScreenFile` name them (src/features/portfolio/lib/screens.ts).
 */
export type ManifestScreenshot = { wide: string; narrow: string; label: string };

/** The pixel sizes of a screen's two files, as `sizes` states them. */
const SCREENSHOT_SIZES = { wide: "1440x960", narrow: "780x1688" } as const;

/** A product's manifest, as each product's `manifest.ts` describes it. */
export type ProductManifestSpec = {
	/** Its address ("/app/taskline"): the manifest's id, and the scope it stays inside. */
	base: string;
	name: string;
	/** The name under its icon, when `name` is too long for it; `name` when unset. */
	shortName?: string;
	description: string;
	/** Where it opens when installed; `base` when unset. */
	start?: string;
	/** Its pages' ground in their default scheme (the splash screen), and the colour they give the window's frame (`manifestThemeColor`). */
	background: string;
	theme: string;
	/** The folder of its icons in public/ ("/taskline", "" for the app's): icon-192.png, icon-512.png, icon-maskable-512.png and `svg`. */
	icons: string;
	/** Its SVG icon's file in that folder; "icon.svg" when unset. */
	svg?: string;
	shortcuts?: ReadonlyArray<ManifestShortcut>;
	/** Listed wide, then narrow, in this order each (decision 0469). */
	screenshots?: ReadonlyArray<ManifestScreenshot>;
};

/**
 * Opening the installed app, from its icon or a shortcut, while a window of it is open brings
 * that window forward on the address asked for, instead of a second window (decision 0468).
 * A browser that doesn't know the first value takes the next.
 */
const LAUNCH_HANDLER = { client_mode: ["navigate-existing", "auto"] } as const;

/**
 * A product's web app manifest in one language (decision 0312: the four products wrote
 * this four times). Its route answers it at `<base>/manifest.webmanifest` and the /ne one;
 * installed, the product opens on `start` and stays inside `base`. The id is the same in
 * both languages, so a product installs once, in the language it was installed from
 * (decision 0468).
 */
export function productManifest(locale: Locale, spec: ProductManifestSpec) {
	return {
		id: spec.base,
		name: spec.name,
		short_name: spec.shortName ?? spec.name,
		description: spec.description,
		lang: locale,
		dir: getTextDirection(locale),
		start_url: localizeHref(spec.start ?? spec.base, { locale }),
		scope: localizeHref(spec.base, { locale }),
		display: "standalone",
		background_color: spec.background,
		theme_color: spec.theme,
		launch_handler: LAUNCH_HANDLER,
		icons: [
			{ src: `${spec.icons}/icon-192.png`, sizes: "192x192", type: "image/png" },
			{ src: `${spec.icons}/icon-512.png`, sizes: "512x512", type: "image/png" },
			{ src: `${spec.icons}/icon-maskable-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
			{ src: `${spec.icons}/${spec.svg ?? "icon.svg"}`, sizes: "any", type: "image/svg+xml" },
		],
		shortcuts: (spec.shortcuts ?? []).map(({ name, url }) => ({ name, url: localizeHref(url, { locale }) })),
		// The install dialog shows the ones of its own form factor: a desktop the wide, a phone the narrow.
		screenshots: (["wide", "narrow"] as const).flatMap((form) =>
			(spec.screenshots ?? []).map((screen) => ({
				src: screen[form],
				sizes: SCREENSHOT_SIZES[form],
				type: "image/webp",
				form_factor: form,
				label: screen.label,
			})),
		),
	};
}

/**
 * The home page's colours, which the app's manifest opens on: the portfolio's ground where
 * there is a portfolio, Graphite's otherwise.
 */
const HOME_THEME_COLORS: ThemeColors = {
	...APP_THEME_COLORS,
	...PORTFOLIO_THEME_COLORS, // @portfolio
};

/**
 * The web app manifest in one language (/manifest.webmanifest and
 * /ne/manifest.webmanifest; the root head links the current one). Its id is "/" and its
 * scope the whole site; a product or /apps installed on its own has a narrower scope of
 * its own, which wins inside it. Its colours are the home page's ground.
 */
export function webManifest(locale: Locale) {
	const color = manifestThemeColor({ themeColors: HOME_THEME_COLORS });
	const manifest = productManifest(locale, {
		base: "/",
		name: clientEnv.VITE_APP_TITLE,
		description: m.site_description({}, { locale }),
		background: color,
		theme: color,
		icons: "",
		svg: "favicon.svg",
		shortcuts: [
			{ name: m.portfolio_nav_work({}, { locale }), url: "/work" }, // @portfolio
			{ name: m.portfolio_nav_journal({}, { locale }), url: "/journal" }, // @portfolio
			{ name: m.portfolio_nav_contact({}, { locale }), url: "/contact" }, // @portfolio
			{ name: m.apps_title({}, { locale }), url: "/apps" }, // @apps
		],
	});
	// The whole site in either language, so leaving the language installed doesn't leave the app.
	return { ...manifest, scope: "/" };
}
