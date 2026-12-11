/**
 * The engine's files (decisions 0257 and 0263): the `stockfish`
 * package's lite single-threaded build, copied unmodified into public/ by
 * `pnpm engine:copy` (scripts/engine-copy.ts, also run by the Vite plugin before dev and
 * build). The names carry a hash of both files, so they're served immutable; the copy
 * refuses files whose hash isn't this one, so a new package version is a change here.
 *
 * The worker loads its .wasm from its own name with ".js" swapped for ".wasm".
 *
 * Served once per language, inside Chaal's pages (`/app/chaal/engine/`, `/ne/app/chaal/engine/`;
 * decision 0472): a dedicated worker belongs to the service worker whose scope holds its own
 * address, so only there can Chaal's service worker answer the engine without the network.
 */
export const ENGINE_PACKAGE = { name: "stockfish", version: "19.0.1", build: "stockfish-19-lite-single" } as const;

/** The engine's name on screen: a name, the same in both languages. */
export const ENGINE_NAME = "Stockfish 19";

/** sha256 over the .js then the .wasm, its first 12 hex characters. */
export const ENGINE_HASH = "38f7c90e0576";

/** The folders the files are served from: one inside each language's Chaal. */
export const ENGINE_DIRS = ["/app/chaal/engine", "/ne/app/chaal/engine"] as const;

/** The engine's files in the folder of `locale`'s Chaal. */
export const engineFiles = (locale: string) => {
	const dir = locale === "ne" ? ENGINE_DIRS[1] : ENGINE_DIRS[0];
	const name = `${dir}/${ENGINE_PACKAGE.build}.${ENGINE_HASH}`;
	return { dir, script: `${name}.js`, wasm: `${name}.wasm`, licence: `${dir}/COPYING.txt` };
};
/** The .wasm's size in bytes: the progress bar's total before the worker reports one. */
export const ENGINE_WASM_BYTES = 1_845_971;
