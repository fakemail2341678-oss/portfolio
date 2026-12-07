import { STATIC_SECURITY_HEADERS } from "@/lib/http/csp";
import { E2E } from "../../e2e/harness/config.ts";

/**
 * What every answer of the server owes a caller over HTTP (G33, tests/api/): the security headers,
 * a request id, and nothing of the server's insides (no stack, no SQL). Shared by the suite over
 * the server functions and the one over the server routes.
 */

/** A request to the harness's production server (E2E.baseURL); never follows a redirect. */
export const apiFetch = (path: string, init: RequestInit = {}): Promise<Response> =>
	fetch(new URL(path, E2E.baseURL), { redirect: "manual", ...init, signal: AbortSignal.timeout(30_000) });

/** A request id, as `x-request-id` carries it. */
const REQUEST_ID = /^[0-9a-f-]{36}$/;

/** What is wrong with an answer's headers: a missing or changed security header, or no request id. */
export function headerProblems(response: Response): string[] {
	const problems = Object.entries(STATIC_SECURITY_HEADERS)
		.filter(([name, value]) => response.headers.get(name) !== value)
		.map(([name]) => `${name}: ${response.headers.get(name) ?? "missing"}`);
	if (!REQUEST_ID.test(response.headers.get("x-request-id") ?? "")) problems.push("no x-request-id");
	return problems;
}

/** Signs of the server's insides in a body: a stack frame, a stack field, SQL or a Postgres error. */
const LEAKS: Array<[what: string, pattern: RegExp]> = [
	["a stack frame", /\bat [\w$.<>]+ \(?(?:file:|node:|[A-Za-z]:\\|\/)[^)\s]*:\d+:\d+/],
	["a stack field", /"stack"\s*:/],
	["SQL", /\b(?:select\b[\s\S]{0,200}\bfrom\s+"|insert into\s+"|delete from\s+"|update\s+"\w+"\s+set\b)/i],
	[
		"a Postgres error",
		/\b(?:relation "|syntax error at|violates (?:foreign key|unique|check|not-null) constraint|duplicate key value)/i,
	],
];

/** What of the server's insides a body shows, if anything. */
export const leakProblems = (body: string): string[] =>
	LEAKS.filter(([, pattern]) => pattern.test(body)).map(([what]) => `the body shows ${what}`);
