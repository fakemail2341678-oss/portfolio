import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, inject, it } from "vitest";
import { type AppErrorCode, HTTP_STATUS } from "@/lib/errors";
import { apiFetch, headerProblems, leakProblems } from "../utils/api-contract";
import { answeredError, decodeNode, encodePayload, type WireValue } from "../utils/server-fn-wire";
import {
	ACCOUNT_GUARDS,
	allDeclaredFunctions,
	type DeclaredFunction,
	functionFiles,
	refusesAnonymous,
	refusesNoRole,
	writtenFunctions,
} from "../utils/server-functions";

/**
 * G33: every server function's contract over HTTP, against the harness's production build
 * (decision 0400). tests/server/functions-contract.test.ts checks the same refusals in process;
 * this adds what only the built server shows: the CSRF check, the method, the security headers,
 * the request id on the wire, and that no answer shows a stack or SQL.
 *
 * - every function the source declares is served (`/_serverFn/<id>`);
 * - the other method: 405 with `Allow`;
 * - no `Sec-Fetch-Site` or `Origin`, a cross-site call, another origin: 403;
 * - signed out, a guest, a member with no role: refused in the envelope as the in-process test expects;
 * - bad input, as the admin: VALIDATION with field errors.
 *
 * The functions and their guards are read from the source (tests/utils/server-functions.ts).
 */

const cookies = inject("apiCookies");
const served = new Set(inject("serverFnIds"));

/** A function's id as Start's build makes it: the SHA-256 of its file and handler's name. */
const idOf = (fn: DeclaredFunction & { file: string }) =>
	createHash("sha256").update(`src/functions/${fn.file}--${fn.name}_createServerFn_handler`).digest("hex");

/** Inputs no schema of ours takes, as in the in-process contract: a number, then an unknown key, then a list. */
const BAD_INPUTS: WireValue[] = [42, { __contract__: true }, [null]];

const SAME_ORIGIN = { "sec-fetch-site": "same-origin" };

type Call = { method?: "GET" | "POST"; data?: WireValue; cookie?: string; headers?: Record<string, string> };

/** Calls a function the way Start's client does, and says what came back. */
async function call(fn: DeclaredFunction & { file: string }, options: Call = {}) {
	const method = options.method ?? fn.method;
	const payload = encodePayload(options.data);
	const query = method === "GET" && options.data !== undefined ? `?payload=${encodeURIComponent(payload)}` : "";
	const response = await apiFetch(`/_serverFn/${idOf(fn)}${query}`, {
		method,
		headers: {
			"x-tsr-serverFn": "true",
			accept: "application/json",
			...(method === "POST" ? { "content-type": "application/json" } : {}),
			...(options.cookie ? { cookie: options.cookie } : {}),
			...(options.headers ?? SAME_ORIGIN),
		},
		...(method === "POST" ? { body: payload } : {}),
	});
	const body = await response.text();
	let error: Record<string, unknown> | undefined;
	if (response.headers.get("x-tss-serialized")) {
		try {
			error = answeredError(decodeNode(JSON.parse(body)));
		} catch {
			error = undefined;
		}
	}
	return { response, body, error };
}

type Answer = Awaited<ReturnType<typeof call>>;

/** What is wrong with an answer beyond its outcome: its headers, and what its body shows. */
const wireProblems = ({ response, body }: Answer) => [...headerProblems(response), ...leakProblems(body)];

/** What is wrong with a refusal in the envelope: its code, its status, its request id. */
function envelopeProblem(answer: Answer, code: AppErrorCode): string | null {
	const status = HTTP_STATUS[code];
	const { error, response } = answer;
	if (!error) return `expected ${code}, got HTTP ${response.status} ${answer.body.slice(0, 120)}`;
	if (error.code !== code) return `expected ${code}, got ${String(error.code)}`;
	if (error.status !== status) return `${code} with status ${String(error.status)}`;
	if (error.requestId !== response.headers.get("x-request-id")) return `${code} without the answer's request id`;
	return null;
}

// learn:start every
const functions = allDeclaredFunctions();
const ran = { functions: 0, method: 0, csrf: 0, anonymous: 0, guest: 0, noRole: 0, badInput: 0 };
const byFile = new Map<string, typeof functions>();
for (const fn of functions) byFile.set(fn.file, [...(byFile.get(fn.file) ?? []), fn]);

describe("every server function over HTTP", () => {
	it("finds every function the source writes, and the build serves each", () => {
		const written = functionFiles().reduce((sum, file) => sum + writtenFunctions(readFileSync(file, "utf8")), 0);
		expect(functions.length).toBeGreaterThan(0);
		expect(functions.length).toBe(written);
		expect(functions.filter((fn) => !served.has(idOf(fn))).map((fn) => `${fn.file} ${fn.name}`)).toEqual([]);
	});

	for (const [file, fns] of byFile) {
		it.concurrent(`${file}: method, CSRF, refusals and bad input`, { timeout: 120_000 }, async () => {
			const problems: string[] = [];
			const note = (fn: DeclaredFunction, what: keyof typeof ran, answer: Answer, problem: string | null) => {
				ran[what] += 1;
				for (const each of [problem, ...wireProblems(answer)]) if (each) problems.push(`${fn.name} (${what}): ${each}`);
			};
			for (const fn of fns) {
				ran.functions += 1;
				const other = fn.method === "GET" ? "POST" : "GET";
				const wrong = await call(fn, { method: other });
				note(
					fn,
					"method",
					wrong,
					wrong.response.status === 405 && wrong.response.headers.get("allow") === fn.method
						? null
						: `${other}: expected 405 with Allow: ${fn.method}, got ${wrong.response.status} (${wrong.response.headers.get("allow")})`,
				);
				for (const [label, headers] of [
					["no origin", {}],
					["cross-site", { "sec-fetch-site": "cross-site" }],
					["another origin", { origin: "https://attacker.example" }],
				] as const) {
					const answer = await call(fn, { headers, cookie: cookies.admin });
					note(fn, "csrf", answer, answer.response.status === 403 ? null : `${label}: got ${answer.response.status}`);
				}
				const first = fn.guards[0] ?? "";
				if (refusesAnonymous(first)) note(fn, "anonymous", ...outcome(await call(fn), "UNAUTHORIZED"));
				if (ACCOUNT_GUARDS.test(first)) {
					note(fn, "guest", ...outcome(await call(fn, { cookie: cookies.guest }), "UNAUTHORIZED"));
				}
				if (refusesNoRole(first)) {
					note(fn, "noRole", ...outcome(await call(fn, { cookie: cookies.member }), "FORBIDDEN"));
				}
				if (fn.validated) {
					let answer = await call(fn, { data: BAD_INPUTS[0], cookie: cookies.admin });
					for (const data of BAD_INPUTS.slice(1)) {
						if (answer.error?.code === "VALIDATION") break;
						answer = await call(fn, { data, cookie: cookies.admin });
					}
					const fields = Object.keys((answer.error?.fieldErrors as object | undefined) ?? {});
					const problem = envelopeProblem(answer, "VALIDATION");
					note(fn, "badInput", answer, problem ?? (fields.length === 0 ? "VALIDATION without field errors" : null));
				}
			}
			expect(problems).toEqual([]);
		});
	}

	// Runs last: every function was called, and each kind of check ran (the core alone has every kind).
	it("checked every function", () => {
		expect(ran.functions).toBe(functions.length);
		for (const what of ["method", "csrf", "anonymous", "guest", "noRole", "badInput"] as const) {
			expect(ran[what], what).toBeGreaterThan(0);
		}
	});
});
// learn:end every

/** An answer and what is wrong with it as a refusal with `code` and `status`. */
const outcome = (answer: Answer, code: AppErrorCode): [Answer, string | null] => [
	answer,
	envelopeProblem(answer, code),
];
