/**
 * Content-Security-Policy for HTML pages (see decision 0081).
 *
 * Scripts: only those carrying this request's nonce ('strict-dynamic' lets them
 * load their own chunks, e.g. route code, Tiptap, posthog-js), so injected
 * <script> tags can't run. Network: same origin plus the configured Sentry,
 * PostHog and Cloudinary upload hosts. Images: same origin plus Cloudinary delivery. Frames: none, or
 * Cloudflare Turnstile's challenge when a captcha is configured. Styles allow inline style attributes (Radix positions popovers
 * with them); stylesheets themselves are same-origin. Violations are reported to
 * CSP_REPORT_PATH when a report URL is given (production, decision 0139). Trusted Types
 * (decision 0375) are sent report-only, or enforced, by CSP_TRUSTED_TYPES.
 */

// Relative, not `@/lib/…`, and with its extension: vite.config.ts imports this file, and Vite's
// config loader doesn't resolve the tsconfig alias (it failed with "Cannot find package '@/lib'")
// and warns of an import without an extension (its native loader, to be the default, needs one).
import { TRUSTED_TYPES_POLICIES } from "../trusted-types.ts";

/** The endpoint browsers send violation reports to (src/routes/api/csp-report.ts). */
export const CSP_REPORT_PATH = "/api/csp-report";
/** Reporting API endpoint name, declared in the Reporting-Endpoints header. */
export const CSP_REPORT_GROUP = "csp";

/** Reporting-Endpoints header value naming the report URL (absolute, as the Reporting API expects). */
export const reportingEndpoints = (reportUrl: string) => `${CSP_REPORT_GROUP}="${reportUrl}"`;

/** What the Content Security Policy needs: the nonce and the extra origins to connect to, load images from, frame and run workers from. */
export type CspOptions = {
	nonce: string;
	/** Extra origins the browser may send data to (Sentry ingest, PostHog, Cloudinary uploads). */
	connectOrigins?: ReadonlyArray<string>;
	/** Extra origins images may load from (Cloudinary delivery). */
	imgOrigins?: ReadonlyArray<string>;
	/** Origins that may be framed and serve scripts our code loads (Cloudflare Turnstile). */
	frameOrigins?: ReadonlyArray<string>;
	/** Origins that may only be framed: frame-src, never script-src or connect-src (a section's embedded players). */
	embedOrigins?: ReadonlyArray<string>;
	/**
	 * Where dedicated workers may load from (worker-src): none unless a section needs one
	 * (Chaal's engine, `'self'`). A worker runs under its own response's CSP (decision 0257).
	 */
	workerOrigins?: ReadonlyArray<string>;
	/** Adds upgrade-insecure-requests (`upgradesInsecureRequests`: not on a loopback host). */
	upgradeInsecureRequests?: boolean;
	/**
	 * Where violations are reported: report-to (Reporting API, with the
	 * Reporting-Endpoints header) and report-uri for browsers without it.
	 */
	reportUrl?: string;
	/** Enforces Trusted Types in this policy (CSP_TRUSTED_TYPES=enforce): a string can't reach a script sink. */
	trustedTypes?: boolean;
};

/** Trusted Types: script sinks take only what a policy made, and only the app's policies may be made. */
const TRUSTED_TYPES_DIRECTIVES = [
	"require-trusted-types-for 'script'",
	`trusted-types ${TRUSTED_TYPES_POLICIES.join(" ")}`,
];

/** Where violations are reported: report-to (Reporting API) and report-uri for browsers without it. */
const reportDirectives = (reportUrl: string) => [`report-uri ${reportUrl}`, `report-to ${CSP_REPORT_GROUP}`];

/** The Content-Security-Policy-Report-Only header that tries Trusted Types out (CSP_TRUSTED_TYPES=report). */
export const buildTrustedTypesReportOnly = (reportUrl: string): string =>
	[...TRUSTED_TYPES_DIRECTIVES, ...reportDirectives(reportUrl)].join("; ");

/** A URL's origin, or null when it is missing or invalid. */
export const originOf = (url: string | undefined): string | null => {
	if (!url) return null;
	try {
		return new URL(url).origin;
	} catch {
		return null;
	}
};

/**
 * Whether a page asked for at `requestUrl` should upgrade insecure requests: everywhere but a
 * loopback host. Safari's WebKit upgrades `http://localhost` too (Chrome and Firefox don't), so a
 * production build tried on localhost (the e2e harness, a container run locally) loaded its
 * stylesheet and scripts from `https://localhost` and failed (decision 0407). The request's
 * host, not its scheme: behind a proxy that ends TLS the request reads as http.
 */
export const upgradesInsecureRequests = (requestUrl: string): boolean =>
	!["localhost", "127.0.0.1", "[::1]"].includes(new URL(requestUrl).hostname);

/** The Content Security Policy header for a page. */
export function buildCsp({
	nonce,
	connectOrigins = [],
	imgOrigins = [],
	frameOrigins = [],
	embedOrigins = [],
	workerOrigins = [],
	upgradeInsecureRequests = false,
	reportUrl,
	trustedTypes = false,
}: CspOptions): string {
	const framed = [...new Set([...frameOrigins, ...embedOrigins])];
	const directives: Record<string, ReadonlyArray<string>> = {
		"default-src": ["'self'"],
		// Host sources only matter to browsers without 'strict-dynamic' (which ignore them otherwise).
		"script-src": [`'nonce-${nonce}'`, "'strict-dynamic'", ...frameOrigins],
		"style-src": ["'self'", "'unsafe-inline'"],
		"img-src": ["'self'", "data:", "blob:", ...imgOrigins],
		"font-src": ["'self'"],
		"connect-src": ["'self'", ...connectOrigins],
		...(framed.length > 0 ? { "frame-src": framed } : {}),
		...(workerOrigins.length > 0 ? { "worker-src": workerOrigins } : {}),
		"object-src": ["'none'"],
		"base-uri": ["'self'"],
		"form-action": ["'self'"],
		"frame-ancestors": ["'none'"],
	};
	const policy = Object.entries(directives).map(([name, values]) => `${name} ${values.join(" ")}`);
	if (upgradeInsecureRequests) policy.push("upgrade-insecure-requests");
	if (trustedTypes) policy.push(...TRUSTED_TYPES_DIRECTIVES);
	// Browsers that know report-to ignore report-uri when both are present.
	if (reportUrl) policy.push(...reportDirectives(reportUrl));
	return policy.join("; ");
}

/** Headers sent on every response (assets and API routes included), set via Nitro routeRules. */
export const STATIC_SECURITY_HEADERS = {
	"strict-transport-security": "max-age=63072000; includeSubDomains",
	"x-content-type-options": "nosniff",
	"referrer-policy": "strict-origin-when-cross-origin",
	"permissions-policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
	"x-frame-options": "DENY",
	"cross-origin-opener-policy": "same-origin",
} as const;

/** The static 404 and 500 pages' policy (src/server/http/static-pages.ts, decision 0308): their one inline stylesheet, nothing else. */
export const STATIC_PAGE_CSP =
	"default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
