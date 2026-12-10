/**
 * ZAP's alerts we accept (G36, decision 0405), each with its reason. An alert is ZAP's `alertRef`
 * (a rule, or a rule's variant: `10055-6`); `paths` narrows an entry to the pages it was found on,
 * `evidence` to what ZAP quoted from the page.
 * Any other alert, or an accepted one on a page outside its `paths`, fails the gate: fix the app,
 * or add an entry here with the reason in the same commit.
 */

// learn:start entry
/** One accepted alert. */
export type Accepted = {
	/** ZAP's alertRef: the rule id, with its variant where the rule has several. */
	ref: string;
	/** ZAP's name for it, for the reader. */
	alert: string;
	/** Why the app does what ZAP reports. */
	reason: string;
	/** Only on these paths (the locale prefix removed); every path when absent. */
	paths?: RegExp;
	/** Only when ZAP's evidence (trimmed) matches; any evidence when absent. */
	evidence?: RegExp;
};
// learn:end entry

/** Every alert the scan may report without failing. */
export const ACCEPTED: Accepted[] = [
	{
		ref: "10062",
		alert: "PII Disclosure",
		reason:
			"Every page carries its request's id, a random UUID (in the dehydrated state, and as a status page's Reference). When its last group's 12 hex characters are all digits and pass the Luhn check, ZAP reads a 12-digit Maestro card. Only exactly 12 digits are accepted: a card number of 13 to 19 digits still fails (decision 0413).",
		evidence: /^\d{12}$/,
	},
	{
		ref: "10109",
		alert: "Modern Web Application",
		reason:
			"Informational: ZAP reads a <noscript> as a sign the page differs without JavaScript. The about page's Ask box says on purpose that asking needs JavaScript and points to the contact page, which works without it (decision 0413).",
		paths: /^\/about$/,
	},
	{
		ref: "10055-4",
		alert: "CSP: Wildcard Directive",
		reason:
			"ZAP counts an absent worker-src as a wildcard. It falls back to script-src, which is nonce-only, so no worker loads; the pages that need one set worker-src 'self' (security.md, Workers).",
	},
	{
		ref: "10055-6",
		alert: "CSP: style-src unsafe-inline",
		reason: "Radix positions popovers with style attributes; scripts stay nonce-only (decision 0081).",
	},
	{
		ref: "10055-3",
		alert: "CSP: Notices",
		reason:
			"report-uri is deprecated, but browsers without the Reporting API still read only it, so the CSP sends both (decision 0139).",
	},
	{
		ref: "10038-3",
		alert: "Content Security Policy (CSP) Report-Only Header Found",
		reason: "Trusted Types run report-only first (decision 0375); the enforced CSP is sent beside it.",
	},
	{
		ref: "10202",
		alert: "Absence of Anti-CSRF Tokens",
		reason:
			"Forms post to server functions or Better Auth, which refuse cross-site calls by Sec-Fetch-Site and Origin (src/middleware/csrf.ts, Better Auth's trustedOrigins), so no token is needed.",
	},
	{
		ref: "90003",
		alert: "Sub Resource Integrity Attribute Missing",
		reason:
			"A preload of a poster from the image host (TMDB; the harness's fake in the scan). Images change on the host's side and SRI doesn't apply to them.",
		paths: /^\/app\/marquee\//, // @marquee
	},
	{
		ref: "90004-1",
		alert: "Cross-Origin-Resource-Policy Header Missing or Invalid",
		reason:
			"Our pages, images and Open Graph cards are meant to be loaded by other sites (link previews, embeds); CORP would block them in browsers.",
	},
	{
		ref: "90004-2",
		alert: "Cross-Origin-Embedder-Policy Header Missing or Invalid",
		reason:
			"COEP would block every cross-origin image without CORP (Lichess, TMDB, Cloudinary); nothing needs cross-origin isolation (Chaal runs the single-threaded engine, decision 0257).",
	},
	{
		ref: "10062",
		alert: "PII Disclosure",
		reason:
			"A chess tournament's id in a Lichess broadcast's standings link reads as a card number; it is public data.",
		paths: /^\/app\/chaal\//, // @chaal
	},
	{
		ref: "10111",
		alert: "Authentication Request Identified",
		reason: "Informational: the sign-in forms ZAP found.",
	},
	{
		ref: "10049-1",
		alert: "Non-Storable Content",
		reason: "Informational: a redirect or an error is not cached, as meant.",
	},
	{
		ref: "10049-3",
		alert: "Storable and Cacheable Content",
		reason:
			"Informational: public pages are cacheable; a page with a user's data carries private, no-store (scanned signed out, ZAP sees none).",
	},
	{
		ref: "10031",
		alert: "User Controllable HTML Element Attribute (Potential XSS)",
		reason:
			"A query value (a filter, a sign-in's redirect) in an attribute: React escapes attributes, and a redirect is kept only when it is a path on this site.",
	},
];
