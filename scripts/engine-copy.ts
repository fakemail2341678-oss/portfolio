#!/usr/bin/env node
/**
 * pnpm engine:copy: copies Chaal's engine into public/app/chaal/engine/ and
 * public/ne/app/chaal/engine/, inside each language's Chaal so its service worker can keep it
 * ("The engine"; decisions 0257, 0263 and 0472). From the `stockfish` package (GPL-3.0) it takes the
 * lite single-threaded build only, `stockfish-19-lite-single.js` (28 KB) and its `.wasm`
 * (1.85 MB), unmodified, and the licence as COPYING.txt; the package's other builds (about
 * 200 MB) stay in node_modules. The copies are named with a hash of both files, so they
 * can be cached for a year; a file whose hash isn't ENGINE_HASH
 * (src/features/chaal/engine/lib/files.ts) is refused, so a new package version is a
 * deliberate change there. The folders are gitignored; the old one (public/chaal/engine/) is
 * deleted.
 *
 * `chaalEngine()` is the Vite plugin that runs this before `vite dev` and `vite build`
 * (vite.config.ts), so a checkout, CI and Vercel need no extra step. It does nothing when
 * the copies are already there.
 */
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { Plugin } from "vite";
import { ENGINE_DIRS, ENGINE_HASH, ENGINE_PACKAGE, engineFiles } from "../src/features/chaal/engine/lib/files.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const target = (served: string) => path.join(ROOT, "public", ...served.split("/").filter(Boolean));

/** Copies the engine when it isn't there yet; returns what it did. Throws on a package that isn't the expected one. */
export function copyEngine(): "copied" | "present" {
	// Where the engine was served before decision 0472.
	rmSync(target("/chaal/engine"), { recursive: true, force: true });
	const copies = ["en", "ne"].map(engineFiles);
	const wanted = copies.flatMap((files) => [files.script, files.wasm, files.licence]).map(target);
	if (wanted.every((file) => existsSync(file) && statSync(file).size > 0)) return "present";

	const require = createRequire(import.meta.url);
	// A literal, so knip sees the package used.
	const manifest = require.resolve("stockfish/package.json");
	const pkg = JSON.parse(readFileSync(manifest, "utf8")) as { version?: string };
	if (pkg.version !== ENGINE_PACKAGE.version) {
		throw new Error(
			`engine-copy: ${ENGINE_PACKAGE.name} is ${pkg.version}, expected ${ENGINE_PACKAGE.version} (src/features/chaal/engine/lib/files.ts)`,
		);
	}
	const dir = path.dirname(manifest);
	const script = path.join(dir, "bin", `${ENGINE_PACKAGE.build}.js`);
	const wasm = path.join(dir, "bin", `${ENGINE_PACKAGE.build}.wasm`);
	const hash = createHash("sha256").update(readFileSync(script)).update(readFileSync(wasm)).digest("hex").slice(0, 12);
	// nosemgrep: ajinabraham.njsscan.crypto.timing_attack_node.node_timing_attack -- compares a file's hash with a pinned one, no secret
	if (hash !== ENGINE_HASH) {
		throw new Error(`engine-copy: the engine's files hash to ${hash}, expected ${ENGINE_HASH}`);
	}

	const keep = new Set(wanted.map((file) => path.basename(file)));
	for (const files of copies) {
		const out = target(files.dir);
		mkdirSync(out, { recursive: true });
		// Older copies (another hash) go: only the current engine is served.
		for (const name of readdirSync(out)) if (!keep.has(name)) rmSync(path.join(out, name), { force: true });
		copyFileSync(script, target(files.script));
		copyFileSync(wasm, target(files.wasm));
		copyFileSync(path.join(dir, "Copying.txt"), target(files.licence));
	}
	return "copied";
}

/** Copies the engine before Vite serves or builds `public/`. */
export function chaalEngine(): Plugin {
	return {
		name: "chaal-engine",
		config() {
			copyEngine();
		},
	};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const result = copyEngine();
	console.log(`engine-copy: ${result} the engine in ${ENGINE_DIRS.join(" and ")}`);
}
