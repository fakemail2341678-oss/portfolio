import { createMiddleware } from "@tanstack/react-start";
import { adsConfigured } from "@/lib/ads/monetag"; // @marquee
import { clientEnv } from "@/lib/env/client";
import {
	buildCsp,
	buildTrustedTypesReportOnly,
	CSP_REPORT_PATH,
	originOf,
	reportingEndpoints,
	upgradesInsecureRequests,
} from "@/lib/http/csp";
import { analyticsAssetsHostOf, analyticsHost, analyticsKey } from "@/lib/observability/analytics";

/** Sentry ingest and PostHog hosts (events and remote config), only when those services are configured. */
const clientConnectOrigins = [
	...new Set(
		[
			originOf(clientEnv.VITE_SENTRY_DSN),
			...(analyticsKey ? [originOf(analyticsHost), originOf(analyticsAssetsHostOf(analyticsHost))] : []),
		].filter((origin): origin is string => origin !== null),
	),
];

/**
 * Cloudinary's upload (connect) and delivery (img) origins when it's configured.
 * Server config, so it's read lazily on the server (this file is part of the
 * isomorphic request middleware chain) and cached.
 */
let cloudinaryOrigins: Promise<{ connect: string[]; img: string[] }> | undefined;
const loadCloudinaryOrigins = () => {
	cloudinaryOrigins ??= import("@/server/attachments/store").then(({ imageStore }) => {
		if (!imageStore) return { connect: [], img: [] };
		const api = originOf(imageStore.config.apiBase);
		const delivery = originOf(imageStore.config.deliveryBase);
		return { connect: api ? [api] : [], img: delivery ? [delivery] : [] };
	});
	return cloudinaryOrigins;
};

/** Cloudflare Turnstile's script and challenge frame, when a captcha is configured (decision 0128). */
const TURNSTILE_ORIGIN = "https://challenges.cloudflare.com";
let turnstileOrigins: Promise<string[]> | undefined;
const loadTurnstileOrigins = () => {
	turnstileOrigins ??= import("@/server/env").then(({ serverEnv }) =>
		serverEnv.TURNSTILE_SITE_KEY ? [TURNSTILE_ORIGIN] : [],
	);
	return turnstileOrigins;
};

/**
 * The products whose pages register a push worker from this origin (`/app/<product>/sw.js`,
 * decision 0380): they get `worker-src 'self'` while push is configured.
 */
const PUSH_PAGES: ReadonlyArray<RegExp> = [
	/^(?:\/ne)?\/app\/taskline(?:\/|$)/, // @taskline
	/^(?:\/ne)?\/app\/kharcha(?:\/|$)/, // @kharcha
];
let pushConfigured: Promise<boolean> | undefined;
const loadPushConfigured = () => {
	pushConfigured ??= import("@/server/env").then(({ serverEnv }) =>
		Boolean(serverEnv.VAPID_PUBLIC_KEY && serverEnv.VAPID_PRIVATE_KEY),
	);
	return pushConfigured;
};

// taskline:start
/** Taskline's pages may open their project's live channel (decision 0383), while TASKLINE_REALTIME_KEY is set. */
const TASKLINE_PAGE = /^(?:\/ne)?\/app\/taskline(?:\/|$)/;
let tasklineLiveOrigins: Promise<string[]> | undefined;
const loadTasklineLiveOrigins = () => {
	tasklineLiveOrigins ??= Promise.all([import("@/server/env"), import("@/server/realtime/ably")]).then(
		([{ serverEnv }, { ABLY_ORIGINS }]) => (serverEnv.TASKLINE_REALTIME_KEY ? [...ABLY_ORIGINS] : []),
	);
	return tasklineLiveOrigins;
};
// taskline:end

// marquee:start
/** Marquee's pages may frame its enabled sources; the player lab also its disabled ones (decision 0230). */
const MARQUEE_PAGE = /^(?:\/ne)?\/(?:app|admin)\/marquee(?:\/|$)/;
const MARQUEE_LAB = /^(?:\/ne)?\/admin\/marquee\/player-lab(?:\/|$)/;
// marquee:end

// chaal:start
/** Chaal's pages may start its engine, a worker from this origin (decisions 0257 and 0263). */
const CHAAL_PAGE = /^(?:\/ne)?\/app\/chaal(?:\/|$)/;
/**
 * And read Lichess's public live data from the browser (the TV, a game being played, a
 * broadcast's PGN: Task 82, decision 0272): LICHESS_API_BASE's origin, lichess.org in production.
 */
let chaalLiveOrigin: Promise<string[]> | undefined;
const loadChaalLiveOrigin = () => {
	chaalLiveOrigin ??= import("@/server/env").then(({ serverEnv }) => {
		const origin = originOf(serverEnv.LICHESS_API_BASE);
		return origin ? [origin] : [];
	});
	return chaalLiveOrigin;
};
// chaal:end

/**
 * Where violations are reported: the page's own host, under the app's public scheme. Behind
 * a proxy that ends TLS the request reads as http, and browsers drop an http report address
 * of an https page (decision 0355).
 */
const reportUrlFor = async (requestUrl: string): Promise<string> => {
	const { serverEnv } = await import("@/server/env");
	const url = new URL(CSP_REPORT_PATH, requestUrl);
	const site = new URL(serverEnv.BETTER_AUTH_URL);
	if (url.host === site.host) url.protocol = site.protocol;
	return url.href;
};

/** CSP_TRUSTED_TYPES (decision 0375): report-only, enforced, or not sent. */
let trustedTypesMode: Promise<"report" | "enforce" | "off"> | undefined;
const loadTrustedTypesMode = () => {
	trustedTypesMode ??= import("@/server/env").then(({ serverEnv }) => serverEnv.CSP_TRUSTED_TYPES);
	return trustedTypesMode;
};

// learn:start nonce
const createNonce = () => {
	const bytes = new Uint8Array(16);
	crypto.getRandomValues(bytes);
	return btoa(String.fromCharCode(...bytes));
};
// learn:end nonce

// learn:start middleware
/**
 * A fresh CSP nonce per request, passed on as `context.nonce` (the router puts
 * it on Start's inline scripts via ssr.nonce, see src/router.tsx) and sent in
 * the Content-Security-Policy header of HTML responses, with violations
 * reported to CSP_REPORT_PATH (Reporting-Endpoints names it for report-to).
 *
 * Production only: Vite's dev server and the TanStack Devtools inject inline
 * scripts without a nonce. The other security headers are static (Nitro
 * routeRules in vite.config.ts) and apply to every response.
 */
export const securityHeadersMiddleware = createMiddleware().server(async ({ next, request }) => {
	const nonce = createNonce();
	const result = await next({ context: { nonce } });
	if (import.meta.env.PROD && result.response.headers.get("content-type")?.includes("text/html")) {
		const [cloudinary, frameOrigins, reportUrl, trustedTypes] = await Promise.all([
			loadCloudinaryOrigins(),
			loadTurnstileOrigins(),
			reportUrlFor(request.url),
			loadTrustedTypesMode(),
		]);
		// What one section's pages add: other pages keep the strict policy.
		const section = {
			embed: [] as string[],
			img: [] as string[],
			connect: [] as string[],
			worker: [] as string[],
			trustedTypes,
		};
		// learn:end middleware
		// marquee:start
		const { pathname } = new URL(request.url);
		if (MARQUEE_PAGE.test(pathname)) {
			const { marqueeCspOrigins } = await import("@/server/marquee/player/csp");
			Object.assign(section, await marqueeCspOrigins({ includeDisabled: MARQUEE_LAB.test(pathname) }));
		}
		// Its ad pages (decision 0301): Monetag's scripts come through 'strict-dynamic' (our code adds the
		// tag), but its frames, images and requests come from hosts it rotates, and its push format
		// registers a worker from this origin. Only there, and only when ads are configured.
		if (adsConfigured) {
			const { isMarqueeAdPath } = await import("@/features/marquee/ads/lib/pages");
			if (isMarqueeAdPath(pathname)) {
				section.embed = [...section.embed, "https:"];
				section.img = [...section.img, "https:"];
				section.connect = [...section.connect, "https:"];
				section.worker = [...section.worker, "'self'"];
				// Its scripts write strings to script sinks from hosts that rotate: no policy can vet them.
				section.trustedTypes = "off";
			}
		}
		// marquee:end
		// chaal:start
		if (CHAAL_PAGE.test(new URL(request.url).pathname)) {
			section.worker.push("'self'");
			section.connect.push(...(await loadChaalLiveOrigin()));
		}
		// chaal:end
		const path = new URL(request.url).pathname;
		// taskline:start
		if (TASKLINE_PAGE.test(path)) section.connect.push(...(await loadTasklineLiveOrigins()));
		// taskline:end
		// learn:start headers
		if (PUSH_PAGES.some((page) => page.test(path)) && (await loadPushConfigured())) section.worker.push("'self'");
		result.response.headers.set("reporting-endpoints", reportingEndpoints(reportUrl));
		if (section.trustedTypes === "report") {
			result.response.headers.set("content-security-policy-report-only", buildTrustedTypesReportOnly(reportUrl));
		}
		result.response.headers.set(
			"content-security-policy",
			buildCsp({
				nonce,
				connectOrigins: [...new Set([...clientConnectOrigins, ...cloudinary.connect, ...section.connect])],
				imgOrigins: [...cloudinary.img, ...section.img],
				frameOrigins,
				embedOrigins: section.embed,
				workerOrigins: section.worker,
				upgradeInsecureRequests: upgradesInsecureRequests(request.url),
				reportUrl,
				trustedTypes: section.trustedTypes === "enforce",
			}),
		);
		// learn:end headers
	}
	return result;
});
