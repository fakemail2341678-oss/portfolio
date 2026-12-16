/**
 * The sections whose pages get a Content Security Policy of their own
 * (src/middleware/security-headers.ts), by path, with or without the locale's prefix.
 *
 * A browser keeps the policy of the document it loaded: a client-side navigation sends no new
 * headers. So a page of one of these sections opened from outside it is a full load (decision
 * 0507); otherwise Taskline opened from the portfolio could not reach its live channel.
 */

// taskline:start
export const TASKLINE_PAGE = /^(?:\/ne)?\/app\/taskline(?:\/|$)/;
// taskline:end
// marquee:start
export const MARQUEE_PAGE = /^(?:\/ne)?\/(?:app|admin)\/marquee(?:\/|$)/;
/** The player lab also frames the disabled sources, which Marquee's other pages may not. */
export const MARQUEE_LAB = /^(?:\/ne)?\/admin\/marquee\/player-lab(?:\/|$)/;
// marquee:end
// chaal:start
export const CHAAL_PAGE = /^(?:\/ne)?\/app\/chaal(?:\/|$)/;
// chaal:end
// kharcha:start
export const KHARCHA_PAGE = /^(?:\/ne)?\/app\/kharcha(?:\/|$)/;
// kharcha:end
// apps:start
export const APPS_PAGE = /^(?:\/ne)?\/apps(?:\/|$)/;
// apps:end

/** The first match names the section, so a part with a wider policy comes before its whole. */
const POLICY_SECTIONS: ReadonlyArray<RegExp> = [
	TASKLINE_PAGE, // @taskline
	MARQUEE_LAB, // @marquee
	MARQUEE_PAGE, // @marquee
	CHAAL_PAGE, // @chaal
	KHARCHA_PAGE, // @kharcha
	APPS_PAGE, // @apps
];

const policySectionOf = (pathname: string) => POLICY_SECTIONS.find((section) => section.test(pathname));

/** The path this document was loaded at: read once, as the app starts, before any navigation. */
const documentPath = typeof window === "undefined" ? undefined : window.location.pathname;

/**
 * Whether `pathname` needs a document of its own: it is in a section with its own policy, and the
 * document (`loadedAt`) was loaded outside that section. Never on the server.
 */
export function needsOwnDocument(pathname: string, loadedAt: string | undefined = documentPath): boolean {
	if (loadedAt === undefined) return false;
	const section = policySectionOf(pathname);
	return section !== undefined && section !== policySectionOf(loadedAt);
}
