import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { TestProject } from "vitest/node";
import { buildCache } from "../../e2e/harness/build-hash.ts";
import { E2E, E2E_PUBLIC_ENV } from "../../e2e/harness/config.ts";

/**
 * Global setup of the `api` project (G33): the suite calls the e2e harness's production server over
 * HTTP, so it needs one running, built from the source as it is. `pnpm gates --only=G33` starts it;
 * by hand, `node e2e/harness/server.ts` in another terminal. This signs in the callers the tests
 * use and reads which server functions the build serves.
 */
declare module "vitest" {
	interface ProvidedContext {
		/** The `cookie` header of each caller: an admin, a member with no role, a guest. */
		apiCookies: { admin: string; member: string; guest: string };
		/** The ids of the server functions the build serves (`/_serverFn/<id>`). */
		serverFnIds: string[];
	}
}

const fail = (message: string): never => {
	throw new Error(`[api] ${message}`);
};

/** The `cookie` header a sign-in's answer sets. */
const cookieOf = (response: Response) =>
	response.headers
		.getSetCookie()
		.map((header) => header.split(";")[0])
		.join("; ");

/** Signs in through Better Auth, with the Origin it requires. */
async function signIn(path: string, body: unknown): Promise<string> {
	const response = await fetch(new URL(path, E2E.baseURL), {
		method: "POST",
		headers: { "content-type": "application/json", origin: E2E.baseURL },
		body: JSON.stringify(body),
	});
	if (!response.ok) fail(`signing in (${path}) answered ${response.status}: ${await response.text()}`);
	const cookie = cookieOf(response);
	if (!cookie) fail(`signing in (${path}) set no cookie`);
	return cookie;
}

/** The function ids in the built resolver (`.output/server/*server-fn-resolver*.mjs`). */
function builtIds(): string[] {
	const dir = join(".output", "server");
	const resolver = readdirSync(dir).find((file) => file.includes("server-fn-resolver") && file.endsWith(".mjs"));
	if (!resolver) return fail("no server function resolver in .output/server: the harness builds it");
	return [...readFileSync(join(dir, resolver), "utf8").matchAll(/"([0-9a-f]{64})": \{/g)].map(([, id = ""]) => id);
}

/** Checks the harness, signs the callers in and reads the build: what every test of the project needs. */
export default async function setup(project: TestProject) {
	const run = await fetch(`${E2E.harnessURL}/e2e/run`, { signal: AbortSignal.timeout(3000) })
		.then((response) => response.json() as Promise<{ build?: string }>)
		.catch(() =>
			fail(
				`no e2e harness answers at ${E2E.harnessURL}. Run \`pnpm gates --only=G33\`, or start \`node e2e/harness/server.ts\` first.`,
			),
		);
	// E2E_SKIP_BUILD=1 takes whatever build is served, as the harness itself does.
	if (process.env.E2E_SKIP_BUILD !== "1" && run.build && run.build !== buildCache(E2E_PUBLIC_ENV).hash) {
		fail(
			"the harness serves a build of older source: stop it (`pnpm gates:clean`) and start it again, or set E2E_SKIP_BUILD=1.",
		);
	}
	await fetch(`${E2E.harnessURL}/e2e/reset-rate-limits`, { method: "POST" });
	const password = E2E.password;
	project.provide("apiCookies", {
		admin: await signIn("/api/auth/sign-in/email", { email: E2E.users.admin.email, password }),
		member: await signIn("/api/auth/sign-in/email", { email: E2E.users.member.email, password }),
		guest: await signIn("/api/auth/sign-in/anonymous", {}),
	});
	project.provide("serverFnIds", builtIds());
}
