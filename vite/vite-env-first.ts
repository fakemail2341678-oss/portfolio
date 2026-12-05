import type { Plugin } from "vite";

/** The browser entry TanStack Start serves in development (`virtual:tanstack-start-dev-client-entry`). */
const DEV_CLIENT_ENTRY = "tanstack-start-dev-client-entry";

/**
 * Development only (decision 0390). In the browser Vite doesn't replace a `define`d value in a
 * module: `/@vite/env` sets each one as a global, among them Start's
 * `process.env.TSS_SERVER_FN_BASE`, which every server function's browser stub reads when its
 * module runs (`createClientRpc`). Only `/@vite/client` imports `/@vite/env`, and Start's dev entry
 * imports neither: they ran when the first module with hot reloading did. The first page after the
 * dev server started could run a server function's module before that, and its route failed with
 * "ReferenceError: process is not defined". The entry now imports `/@vite/env` before anything else.
 */
export const viteEnvFirst = (): Plugin => ({
	name: "vite-env-first",
	apply: "serve",
	transform(code, id) {
		if (!id.includes(DEV_CLIENT_ENTRY)) return;
		return { code: `import "/@vite/env";\n${code}`, map: null };
	},
});
