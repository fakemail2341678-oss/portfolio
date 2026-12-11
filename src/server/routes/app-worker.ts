/**
 * GET /app/<section>/sw.js, /apps/sw.js and their /ne ones (vite.config.ts, nitro.routes): the
 * service worker of an installable section in that language (src/server/pwa/worker.ts, decision
 * 0470), which also shows the section's push notifications (decision 0380). Its scope is the
 * section's path (`/ne/app/kharcha`): that section's pages in that language. Without a build
 * (dev, tests) the worker caches nothing. Each keeps the reads the build lists for it, and Chaal's
 * its engine, pieces and sounds too (decision 0472).
 */
import build from "virtual:pwa-build";
import { CHAAL_BRAND } from "@/features/chaal/lib/brand"; // @chaal
import { chaalOfflineFiles } from "@/features/chaal/lib/offline"; // @chaal
import { KHARCHA_BRAND } from "@/features/kharcha/lib/brand"; // @kharcha
import { TASKLINE_BRAND } from "@/features/taskline/lib/brand"; // @taskline
import { AppError } from "@/lib/errors";
import type { HeadLink } from "@/lib/section-brand";
import { APP_ICONS } from "@/lib/section-brand"; // @apps
import type { Locale } from "@/paraglide/runtime";
import { appsManifest } from "../apps/manifest"; // @apps
import { chaalManifest } from "../chaal/manifest"; // @chaal
import { defineApiRoute } from "../http/api-route";
import { SERVER_FN_BASE } from "../http/server-fn-path";
import { staticOfflinePage } from "../http/static-pages";
import { kharchaManifest } from "../kharcha/manifest"; // @kharcha
import { appWorker } from "../pwa/worker";
import { tasklineManifest } from "../taskline/manifest"; // @taskline

type Section = {
	/** Its manifest: the offline page shows its short name. */
	manifest: (locale: Locale) => { short_name: string };
	/** The icons its pages link: saved with the fixed files, so a page shown offline has its icon. */
	icons: ReadonlyArray<HeadLink>;
	/** Files outside the build its worker keeps, in a language. */
	fixed?: (locale: Locale) => ReadonlyArray<string>;
};

/** Each installable section by its folder's name. */
const SECTIONS: Readonly<Record<string, Section>> = {
	taskline: { manifest: tasklineManifest, icons: TASKLINE_BRAND.icons }, // @taskline
	kharcha: { manifest: kharchaManifest, icons: KHARCHA_BRAND.icons }, // @kharcha
	chaal: { manifest: chaalManifest, icons: CHAAL_BRAND.icons, fixed: chaalOfflineFiles }, // @chaal
	apps: { manifest: appsManifest, icons: APP_ICONS }, // @apps
};

/** Each path's script, made once: nothing in it changes while the server runs. */
const scripts = new Map<string, string>();

const scriptFor = (path: string, locale: Locale): string | undefined => {
	const known = scripts.get(path);
	if (known) return known;
	const scope = path.slice(0, path.lastIndexOf("/"));
	const name = scope.split("/").at(-1) ?? "";
	const section = SECTIONS[name];
	if (!section) return undefined;
	const script = appWorker({
		scope,
		build: build.id,
		assets: build.assets,
		shell: build.shells[name] ?? [],
		fixed: [...section.icons.map((icon) => icon.href), ...(section.fixed?.(locale) ?? [])],
		serverFns: SERVER_FN_BASE,
		reads: build.reads[name] ?? [],
		offline: staticOfflinePage(locale, section.manifest(locale).short_name, section.icons),
	});
	scripts.set(path, script);
	return script;
};

export default defineApiRoute({
	name: "app-worker",
	methods: ["GET"],
	handler: ({ url, locale }) => {
		const script = scriptFor(url.pathname, locale);
		if (!script) throw new AppError("NOT_FOUND", "This section has no worker");
		return new Response(script, {
			headers: {
				// Its scope is the section's path without the closing slash, one level above its folder, so it
				// covers the section's start page too (src/lib/pwa/browser.ts).
				"service-worker-allowed": url.pathname.slice(0, url.pathname.lastIndexOf("/")),
				"content-type": "text/javascript; charset=utf-8",
				// The browser checks a worker for updates itself; this keeps a new build's worker from waiting a day.
				"cache-control": "public, max-age=0, must-revalidate",
				// The worker's own policy: it fetches nothing but this site's pages, files and the notification's icon.
				"content-security-policy": "default-src 'self'",
			},
		});
	},
}).nitro;
