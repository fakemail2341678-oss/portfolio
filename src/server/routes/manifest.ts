/**
 * GET /manifest.webmanifest and /<locale>/manifest.webmanifest (vite.config.ts,
 * nitro.routes): the web app manifest in that language (src/server/seo/manifest.ts), and
 * /apps/manifest.webmanifest and the /ne one: the showcase apps' (decision 0468).
 *
 * A Nitro route, not a Start server route: browsers fetch manifests with
 * `Sec-Fetch-Dest: manifest`, and Nitro's dev server hands such requests to
 * Vite's static files unless a Nitro route matches (the same issue as images,
 * decision 0067), so a Start route answered 404 in dev only.
 */
import type { Locale } from "@/paraglide/runtime";
import { appsManifest } from "../apps/manifest"; // @apps
import { defineApiRoute } from "../http/api-route";
import { manifestResponse, webManifest } from "../seo/manifest";

/** The sections whose manifest is answered here, as no route file of their own does, by the path's end. */
const SECTION_MANIFESTS: ReadonlyArray<readonly [string, (locale: Locale) => object]> = [
	["/apps/manifest.webmanifest", appsManifest], // @apps
];

/** The manifest a path asks for: a section's own, or the app's. */
const manifestFor = (path: string, locale: Locale): object =>
	(SECTION_MANIFESTS.find(([end]) => path.endsWith(end))?.[1] ?? webManifest)(locale);

export default defineApiRoute({
	name: "manifest",
	methods: ["GET"],
	handler: ({ url, locale }) => manifestResponse(manifestFor(url.pathname, locale)),
}).nitro;
