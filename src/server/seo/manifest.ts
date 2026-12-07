import "@tanstack/react-start/server-only";
import { clientEnv } from "@/lib/env/client";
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

/** A product's manifest, as each product's `manifest.ts` describes it. */
export type ProductManifestSpec = {
	/** Its address ("/app/taskline"): the manifest's id, and the scope it stays inside. */
	base: string;
	name: string;
	description: string;
	/** Where it opens when installed; `base` when unset. */
	start?: string;
	/** The light theme's background, and the colour of the window's frame. */
	background: string;
	theme: string;
	/** The folder of its icons in public/ ("/taskline"): icon-192.png, icon-512.png, icon-maskable-512.png and icon.svg. */
	icons: string;
};

/**
 * A product's web app manifest in one language (decision 0312: the four products wrote
 * this four times). Its route answers it at `<base>/manifest.webmanifest` and the /ne one;
 * installed, the product opens on `start` and stays inside `base`.
 */
export function productManifest(locale: Locale, spec: ProductManifestSpec) {
	return {
		id: spec.base,
		name: spec.name,
		short_name: spec.name,
		description: spec.description,
		lang: locale,
		dir: getTextDirection(locale),
		start_url: localizeHref(spec.start ?? spec.base, { locale }),
		scope: localizeHref(spec.base, { locale }),
		display: "standalone",
		background_color: spec.background,
		theme_color: spec.theme,
		icons: [
			{ src: `${spec.icons}/icon-192.png`, sizes: "192x192", type: "image/png" },
			{ src: `${spec.icons}/icon-512.png`, sizes: "512x512", type: "image/png" },
			{ src: `${spec.icons}/icon-maskable-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
			{ src: `${spec.icons}/icon.svg`, sizes: "any", type: "image/svg+xml" },
		],
	};
}

/**
 * The web app manifest in one language (/manifest.webmanifest and
 * /ne/manifest.webmanifest; the root head links the current one). Colours match
 * the light theme's --background and the icon tile.
 */
export function webManifest(locale: Locale) {
	return {
		name: clientEnv.VITE_APP_TITLE,
		short_name: clientEnv.VITE_APP_TITLE,
		description: m.site_description({}, { locale }),
		lang: locale,
		dir: getTextDirection(locale),
		start_url: localizeHref("/", { locale }),
		scope: "/",
		display: "standalone",
		background_color: "#ffffff",
		theme_color: "#18181b",
		icons: [
			{ src: "/icon-192.png", sizes: "192x192", type: "image/png" },
			{ src: "/icon-512.png", sizes: "512x512", type: "image/png" },
			{ src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
			{ src: "/favicon.svg", sizes: "any", type: "image/svg+xml" },
		],
	};
}
