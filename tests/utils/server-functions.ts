import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

/**
 * The server functions as the source declares them, read the way the guard test reads them
 * (tests/server/functions-guards.test.ts checks each against its declared list). Shared by the
 * in-process contract (tests/server/functions-contract.test.ts) and the one over HTTP
 * (tests/api/functions-http.test.ts, G33), so both check the same functions the same way.
 */

/** The folder of the server functions. */
export const FUNCTIONS_DIR = join(process.cwd(), "src", "functions");

/** Every functions file under `dir` (`_lib` holds helpers, not functions). */
export const functionFiles = (dir = FUNCTIONS_DIR): string[] =>
	readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) return entry.name === "_lib" ? [] : functionFiles(path);
		return entry.name.endsWith(".ts") ? [path] : [];
	});

/** A file's path under src/functions, with forward slashes: `taskline/tasks.ts`. */
export const functionsPath = (file: string): string => relative(FUNCTIONS_DIR, file).replaceAll("\\", "/");

/** One `createServerFn` of a file: its name, method, guards in order, and whether it validates input. */
export type DeclaredFunction = { name: string; method: "GET" | "POST"; guards: string[]; validated: boolean };

/** Each `createServerFn` of a file's source. */
export const declaredFunctions = (source: string): DeclaredFunction[] =>
	[
		...source.matchAll(
			/export const (\w+) = createServerFn\(\{ method: "(GET|POST)" \}\)\s*\.middleware\(\[([\s\S]*?)\]\)(\s*\.validator\()?/g,
		),
	].map(([, name = "", method, list = "", validator]) => ({
		name,
		method: method === "GET" ? "GET" : "POST",
		guards: list
			.split(/,(?![^(]*\))/)
			.map((guard) => guard.trim())
			.filter(Boolean),
		validated: Boolean(validator),
	}));

/** How many `createServerFn(` a file's source writes, to check that the parse found each. */
export const writtenFunctions = (source: string): number => source.match(/createServerFn\(/g)?.length ?? 0;

/** Every declared function of every file, with its file. */
export const allDeclaredFunctions = (): Array<DeclaredFunction & { file: string }> =>
	functionFiles().flatMap((file) =>
		declaredFunctions(readFileSync(file, "utf8")).map((fn) => ({ ...fn, file: functionsPath(file) })),
	);

/** Whether a first guard refuses an anonymous caller. `requireDev` refuses only in a production build. */
export const refusesAnonymous = (guard: string): boolean => guard.startsWith("require") && guard !== "requireDev";

/** Guards that need an account, not a guest's session (the core's; the products and the apps take guests). */
export const ACCOUNT_GUARDS = /^(requireUser|requireAccountOwner|requireAdminAccess|require(Any)?Permission\()/;

/** Whether a first guard refuses a signed-in caller without the right role. */
export const refusesNoRole = (guard: string): boolean =>
	/^require(Any)?Permission\(/.test(guard) || guard === "requireAdminAccess";
