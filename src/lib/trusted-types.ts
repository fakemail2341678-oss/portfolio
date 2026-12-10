import type { SafeHtml } from "@/lib/safe-html";

/**
 * Trusted Types (decision 0375). With `require-trusted-types-for 'script'` in the CSP, the
 * browser refuses a string at a DOM sink that can run script (`innerHTML`, `DOMParser`, a
 * script's `src`, `new Worker`): only a value a named policy made gets through. The app's
 * own sinks go through the functions below, each a gate on one kind of value; library code
 * that writes strings meets the `default` policy, which lets only harmless values through.
 *
 * On the server and in a browser without Trusted Types every function returns its input.
 * The policies are made on first use and never leave this file.
 */

type Rules = {
	createHTML?: (input: string, type?: string, sink?: string) => string | null;
	createScriptURL?: (input: string, type?: string, sink?: string) => string | null;
	createScript?: (input: string, type?: string, sink?: string) => string | null;
};
type Policy = {
	createHTML: (input: string) => TrustedHTML;
	createScriptURL: (input: string) => unknown;
};
type Factory = {
	createPolicy: (name: string, rules: Rules) => Policy;
	defaultPolicy: Policy | null;
};

/** The policy names the CSP's `trusted-types` directive allows (src/lib/http/csp.ts). */
export const TRUSTED_TYPES_POLICIES = [
	"default",
	"safe-html",
	"inert-html",
	"script-url",
	// DOMPurify's own policy, which posthog-js bundles (its surveys' HTML).
	"dompurify",
] as const;

// The DOM types this TypeScript ships have no Trusted Types: the factory is read by its shape.
const factory = (): Factory | undefined =>
	typeof window === "undefined" ? undefined : (window as unknown as { trustedTypes?: Factory }).trustedTypes;

/** Makes a policy once, on first use; null where the browser has no Trusted Types. */
const lazyPolicy = (name: (typeof TRUSTED_TYPES_POLICIES)[number], rules: Rules) => {
	let policy: Policy | null | undefined;
	return (): Policy | null => {
		policy ??= factory()?.createPolicy(name, rules) ?? null;
		return policy;
	};
};

// learn:start default
/** What React writes to make a `<script>` element it renders on the client (JSON-LD on a navigation). */
const REACT_SCRIPT_SHELL = "<script></script>";

/** A URL's origin, read against the page's (a path is this origin's), or null when it doesn't parse. */
const originOf = (url: string, pageOrigin: string): string | null => {
	try {
		return new URL(url, pageOrigin).origin;
	} catch {
		return null;
	}
};

/**
 * The `default` policy's rules: what a library may write to a sink without a policy of its
 * own. Exported for its unit test. Never throws: an exception at a sink propagates even
 * under a report-only policy, where it would break the page.
 */
export const defaultPolicyRules = (scriptOrigins: ReadonlyArray<string>, pageOrigin: string): Rules => ({
	createHTML: (input, _type, sink) => {
		// Called by name, not by the browser at a sink: a library choosing to trust its own value
		// (ProseMirror's clipboard parser, into a detached document). Code that can call it already runs.
		if (sink === undefined) return input;
		// Without "<" the parser makes text only (JSON-LD, which is escaped; Tiptap's stylesheet).
		if (input === REACT_SCRIPT_SHELL || !input.includes("<")) return input;
		return null;
	},
	createScriptURL: (input) => {
		const origin = originOf(input, pageOrigin);
		return origin !== null && (origin === pageOrigin || scriptOrigins.includes(origin)) ? input : null;
	},
	// No script text from a string, ever.
	createScript: () => null,
});

/**
 * Makes the `default` policy (src/client.tsx, before hydration). `scriptOrigins` are the
 * hosts a library may load scripts from by itself (PostHog's assets host); this origin is
 * always allowed.
 */
export function installTrustedTypes(scriptOrigins: ReadonlyArray<string>): void {
	const types = factory();
	if (!types || types.defaultPolicy) return;
	types.createPolicy("default", defaultPolicyRules(scriptOrigins, window.location.origin));
}
// learn:end default

// learn:start sinks
const safeHtmlPolicy = lazyPolicy("safe-html", { createHTML: (input) => input });

/**
 * The sanitizer's output as TrustedHTML, for `RichTextContent`'s innerHTML. Only a
 * `SafeHtml` gets in, which only the server-side sanitizer makes.
 */
export const trustedSafeHtml = (html: SafeHtml): TrustedHTML | SafeHtml => safeHtmlPolicy()?.createHTML(html) ?? html;

const inertHtmlPolicy = lazyPolicy("inert-html", { createHTML: (input) => input });

/**
 * Parses HTML into a document that is never shown: no browsing context, so its scripts don't
 * run and its images don't load. The caller reads the nodes (the editor turns them into its
 * own document) and never moves them into the page.
 */
export function parseInertHtml(html: string): HTMLElement {
	const trusted = inertHtmlPolicy()?.createHTML(html) ?? html;
	// The DOM types know no TrustedHTML: parseFromString takes one where the browser has them.
	return new DOMParser().parseFromString(trusted as string, "text/html").body;
}

const scriptUrlPolicy = lazyPolicy("script-url", {
	createScriptURL: (input) => {
		const url = new URL(input, window.location.href);
		return url.origin === window.location.origin || url.protocol === "https:" ? input : null;
	},
});

/**
 * A script's URL for `script.src` or `new Worker()`: this origin's, or an https URL the code
 * names (Turnstile, the ad tag), never a `data:`, `blob:` or `javascript:` one.
 */
export function trustedScriptUrl(url: string): string {
	const policy = scriptUrlPolicy();
	// The DOM types know no TrustedScriptURL: the sinks take one where the browser has them.
	return policy ? (policy.createScriptURL(url) as string) : url;
}
// learn:end sinks
