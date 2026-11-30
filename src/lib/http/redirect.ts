import { z } from "zod";

/** A made-up origin to resolve paths against: only whether the result stays on it matters. */
const PROBE_ORIGIN = "http://same-site.invalid";

/** Control characters and backslashes: URL parsers drop or turn them into slashes. */
// biome-ignore lint/suspicious/noControlCharactersInRegex: matching control characters is the point.
const UNSAFE_CHARACTERS = /[\u0000-\u001f\u007f\\]/;

/**
 * A return path made safe, or null (decision 0354). It must start with "/" and hold no
 * control character or backslash; resolved as a URL it must stay on the same origin,
 * and its path must not start with "//", which a later step could read as another host
 * (dot segments such as "/.//host" resolve to one). The result is the normalized path,
 * search and hash, never the raw value.
 */
export function sameSitePath(value: string): string | null {
	if (!value.startsWith("/") || UNSAFE_CHARACTERS.test(value)) return null;
	const url = new URL(value, PROBE_ORIGIN);
	if (url.origin !== PROBE_ORIGIN || url.pathname.startsWith("//")) return null;
	return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * A same-site return path for ?redirect=, normalized by `sameSitePath`: never
 * another host, an absolute URL or a path a URL parser could turn into one, so
 * login can't be turned into an open redirect.
 */
export const safeRedirectPath = z
	.string()
	.max(2048)
	.refine((value) => sameSitePath(value) !== null)
	.transform((value) => sameSitePath(value) ?? "/");

/**
 * The search of the sign-in pages: where to go afterwards, and why the visitor was sent
 * here. "session-ended": a page they had open asked the server for something after their
 * session expired or was revoked (src/middleware/session-expiry.ts); the login page says so.
 */
export const redirectSearchSchema = z.object({
	redirect: safeRedirectPath.optional().catch(undefined),
	reason: z.enum(["session-ended"]).optional().catch(undefined),
});

/** The `redirect` search param, validated to a path on this site. */
export type RedirectSearch = z.infer<typeof redirectSearchSchema>;
