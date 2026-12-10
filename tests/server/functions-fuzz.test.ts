import { AsyncLocalStorage } from "node:async_hooks";
import { readFileSync } from "node:fs";
import fc from "fast-check";
import { afterAll, describe, expect, it, vi } from "vitest";
import type { z } from "zod";
import { ALL_PERMISSIONS } from "@/features/rbac/lib/permissions";
import { isAppError } from "@/lib/errors";
import type { Session } from "@/lib/session";
import { normalizeServerError } from "@/server/http/errors";
import { runInRequestScope } from "@/server/http/request-scope";
import { declaredFunctions, functionFiles, functionsPath, writtenFunctions } from "../utils/server-functions";
import { inputArbitrary } from "../utils/zod-arbitrary";

/**
 * G39 (`pnpm test:fuzz`, decision 0401): every server function, called with inputs made from its
 * own Zod schema plus hostile values (tests/utils/zod-arbitrary.ts), answers with a result or a
 * refusal: never INTERNAL (a 500), never TIMEOUT, never an error outside the envelope, and never
 * a polluted Object prototype. As an admin with every permission, on a migrated PGlite, with the
 * network down (every `fetch` fails, so an outside service must answer UPSTREAM_UNAVAILABLE or a
 * refusal).
 *
 * The handlers really run here, unlike in the contract test (functions-contract.test.ts): without
 * Start's compiler `.handler(fn)` keeps no server body, so `createServerFn` is wrapped to hand
 * Start the handler as its server body too, the way the compiled build does. `zodInput` is wrapped
 * to keep its schema, which the inputs are made from.
 *
 * The seed is fixed on CI and random elsewhere; the describe's title prints it. Replay a failure
 * with `FUZZ_SEED=<seed> pnpm test:fuzz`; `FUZZ_RUNS` sets the inputs per function.
 */

// learn:start mocks
const SEED = Number(process.env.FUZZ_SEED ?? (process.env.CI ? 39 : Math.floor(Math.random() * 2 ** 31)));
const RUNS = Number(process.env.FUZZ_RUNS ?? 12);
/** A call that takes longer than this hangs (a runaway regex, a lost await). */
const CALL_MS = 10_000;

const getServerSession = vi.hoisted(() => vi.fn<() => Promise<Session | null>>());
vi.mock("@/server/auth/session", () => ({
	getServerSession,
	getServerSessionRow: async () => ({ id: "fuzz-session", impersonatedBy: null }),
	forgetSession: () => {},
	sentSessionCookie: () => false,
}));
vi.mock("@/server/db/client", async () => {
	const { createTestDb } = await import("../utils/test-db");
	return { db: (await createTestDb()).db };
});

/** The schema each validator was made from (set by the wrapped `zodInput`). */
const SCHEMA = Symbol.for("fuzz:schema");
type Validator = { parse: (input: unknown) => unknown; [SCHEMA]?: z.ZodType };

vi.mock("@/functions/_lib/validator", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/functions/_lib/validator")>();
	return {
		zodInput: (schema: z.ZodType) => Object.assign(actual.zodInput(schema), { [Symbol.for("fuzz:schema")]: schema }),
	};
});

vi.mock("@tanstack/react-start", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@tanstack/react-start")>();
	type Builder = {
		middleware: (list: unknown) => Builder;
		validator: (validator: unknown) => Builder;
		handler: (...fns: unknown[]) => object;
	};
	/** Start's builder, with the handler handed over as the server body and the validator kept. */
	const compiled = (builder: Builder, validator?: unknown): Builder => ({
		middleware: (list) => compiled(builder.middleware(list), validator),
		validator: (next) => compiled(builder.validator(next), next),
		handler: (fn) => Object.assign(builder.handler(fn, fn), { fuzzValidator: validator }),
	});
	return {
		...actual,
		createServerFn: (...args: Parameters<typeof actual.createServerFn>) =>
			compiled(actual.createServerFn(...args) as unknown as Builder),
	};
});

// No call leaves the machine: an outside service is down for the whole run.
vi.stubGlobal("fetch", () => Promise.reject(new TypeError("fetch failed (G39: the network is down)")));
// learn:end mocks

const ADMIN: Session = {
	user: { id: "admin-1", email: "admin@example.com", name: "Admin", role: "admin", twoFactorEnabled: true },
	permissions: [...ALL_PERMISSIONS],
};

type Runnable = {
	__executeServer: (options: { data: unknown; context: object }) => Promise<{ error?: unknown }>;
	fuzzValidator?: Validator;
};
type Storage = AsyncLocalStorage<unknown>;

/** Start's two request storages, shared through globalThis by its packages. */
const storage = (key: string): Storage => {
	const global = globalThis as unknown as Record<symbol, Storage | undefined>;
	const symbol = Symbol.for(key);
	global[symbol] ??= new AsyncLocalStorage();
	return global[symbol];
};
const events = storage("tanstack-start:event-storage");
const starts = storage("tanstack-start:start-storage-context");

/** A call's outcome: what the caller gets, normalized as the error middleware does, and what was thrown. */
type Outcome = { answer: unknown; cause: unknown };

/** Calls `fn` with `data` as Start would. */
async function call(fn: Runnable, data: unknown, method: string): Promise<Outcome> {
	const request = new Request("https://app.test/_serverFn/fuzz", { method });
	let outcome: Outcome = { answer: undefined, cause: undefined };
	await runInRequestScope(async (requestId) => {
		const run = events.run({ request, requestUrl: new URL(request.url) }, () =>
			starts.run(
				{ request, startOptions: {}, contextAfterGlobalMiddlewares: {}, executedRequestMiddlewares: new Set() },
				() => fn.__executeServer({ data, context: {} }),
			),
		);
		let timer: ReturnType<typeof setTimeout> | undefined;
		const hang = new Promise<{ error: unknown }>((resolve) => {
			// timer: a call that never settles is a finding, not a stuck test.
			timer = setTimeout(() => resolve({ error: new Error(`no answer in ${CALL_MS} ms`) }), CALL_MS);
		});
		const settle = (cause: unknown) => {
			outcome = { answer: cause === undefined ? undefined : normalizeServerError(cause, requestId), cause };
		};
		try {
			settle((await Promise.race([run, hang])).error);
		} catch (error) {
			settle(error);
		} finally {
			clearTimeout(timer);
		}
		return new Response();
	});
	return outcome;
}

/** The thrown error in a line: its message and where it was thrown, for the report. */
const describeCause = (cause: unknown): string => {
	if (!(cause instanceof Error)) return String(cause);
	const at = cause.stack?.split("\n").find((line) => line.includes("/src/")) ?? "";
	// A database error's own message and SQLSTATE, under the query builder's "Failed query".
	const inner = cause.cause as { message?: string; code?: string } | undefined;
	const why = inner?.message ? ` [${inner.code ?? "?"}: ${inner.message.slice(0, 200)}]` : "";
	return `${cause.name}: ${cause.message.slice(0, 300)}${why} ${at.trim()}`;
};

// learn:start finding
/** Why an outcome breaks the contract, or null when it is a result or a refusal. */
const finding = ({ answer, cause }: Outcome): string | null => {
	if (answer === undefined) return null;
	if (!isAppError(answer)) {
		// Router control flow (a redirect, notFound()) is an answer too.
		const flow = answer as { isNotFound?: boolean; options?: { href?: string; to?: string } };
		return flow.isNotFound || flow.options?.href || flow.options?.to ? null : `left the envelope: ${String(answer)}`;
	}
	if (answer.code === "INTERNAL" || answer.code === "TIMEOUT") return `${answer.code} (${describeCause(cause)})`;
	return null;
};

/** Whether something wrote onto Object.prototype. */
const polluted = () => Object.keys(Object.prototype).length > 0 || "polluted" in {};
// learn:end finding

/** Functions whose INTERNAL is their job, each with why. Nothing else may answer it. */
const MEANT_TO_CRASH: Record<string, string> = {
	"examples.ts#getExampleFailure": "/dev/examples' error demo: its `crash` case shows how an unexpected error arrives",
};

// learn:start every
const files = functionFiles();
const ran = { functions: 0, calls: 0, refused: 0, codes: {} as Record<string, number> };

describe(`fuzzing every server function (seed ${SEED}, ${RUNS} inputs each)`, () => {
	const written = files.reduce((sum, file) => sum + writtenFunctions(readFileSync(file, "utf8")), 0);

	afterAll(() => {
		vi.unstubAllGlobals();
	});

	for (const file of files) {
		it(functionsPath(file), { timeout: 600_000 }, async () => {
			getServerSession.mockResolvedValue(ADMIN);
			vi.spyOn(console, "info").mockImplementation(() => {});
			vi.spyOn(console, "warn").mockImplementation(() => {});
			vi.spyOn(console, "error").mockImplementation(() => {});
			const module = (await import(/* @vite-ignore */ file)) as Record<string, Runnable>;
			const problems: string[] = [];
			for (const { name, method } of declaredFunctions(readFileSync(file, "utf8"))) {
				const fn = module[name];
				if (!fn?.__executeServer) {
					problems.push(`${name}: not a server function`);
					continue;
				}
				ran.functions += 1;
				const result = await fc.check(
					fc.asyncProperty(inputArbitrary(fn.fuzzValidator?.[SCHEMA]), async (input) => {
						const outcome = await call(fn, input, method);
						ran.calls += 1;
						const code =
							outcome.answer === undefined ? "answered" : isAppError(outcome.answer) ? outcome.answer.code : "router";
						if (code !== "answered") ran.refused += 1;
						ran.codes[code] = (ran.codes[code] ?? 0) + 1;
						const meant = `${functionsPath(file)}#${name}` in MEANT_TO_CRASH && isAppError(outcome.answer);
						const why = (meant ? null : finding(outcome)) ?? (polluted() ? "polluted Object.prototype" : null);
						if (why) throw new Error(why);
					}),
					{ seed: SEED, numRuns: RUNS, endOnFailure: true },
				);
				if (result.failed) {
					const input = JSON.stringify(result.counterexample?.[0], (_, value) =>
						typeof value === "string" && value.length > 200 ? `${value.slice(0, 200)}… (${value.length})` : value,
					);
					problems.push(`${name}: ${String(result.errorInstance)} with ${input?.slice(0, 600)}`);
				}
			}
			expect(problems, `replay: FUZZ_SEED=${SEED} pnpm test:fuzz`).toEqual([]);
		});
	}

	// Runs last: every `createServerFn(` in the source was fuzzed, and some inputs got past the checks.
	it("fuzzed every function", () => {
		// What the calls answered, so a run shows how many got past the validators and guards.
		process.stdout.write(`G39: ${ran.calls} calls, ${JSON.stringify(ran.codes)}\n`);
		expect(ran.functions).toBe(written);
		expect(ran.calls).toBeGreaterThanOrEqual(written);
		expect(ran.refused).toBeLessThan(ran.calls);
	});
});
// learn:end every
