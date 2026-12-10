import { createHash } from "node:crypto";
import type { Plugin, Rolldown } from "vite";

/** What `virtual:pwa-build` holds: the build a section's worker belongs to (src/server/routes/app-worker.ts). */
export type PwaBuild = {
	/** Names the client build: a hash of its file names, so a deploy that changes no file keeps it. Null when there is no build (dev, tests): the worker then caches nothing. */
	id: string | null;
	/** Where the build's hashed files are served (`/assets/`): the worker keeps what it fetches from there. */
	assets: string;
	/** Per installable section, the files its worker saves when it installs (its shell). */
	shells: Readonly<Record<string, ReadonlyArray<string>>>;
};

const ID = "virtual:pwa-build";
const RESOLVED = `\0${ID}`;

/** The root route: every section's pages render inside it. */
const ROOT_ROUTE = "src/routes/__root.tsx";

/**
 * Writes each build's hashed file list and id into the server as the module `virtual:pwa-build`
 * (decision 0470), for the service worker each installable section serves at its own path.
 *
 * A section's shell is what any of its pages needs before its own route: the client entry and
 * everything it imports statically, the root route, and the section's layouts (every `route.tsx`
 * in its folder of `src/routes`, or the file named like the folder: `_apps.tsx`), each with what
 * it imports statically, the stylesheets those import and the ones they link (`….css?url` in a
 * head: the app's and the section's own, not every section's the entry knows of). Fonts are not
 * in it: a stylesheet names every subset, the browser fetches the few a page uses, and the worker
 * keeps those, like a page's own files, the first time a page loads them.
 *
 * Shared by every environment (`sharedDuringBuild`): the client's bundle is read when it is
 * written, and Nitro's environment, built after it, loads the module. Dev and tests get no build.
 */
export function pwaBuild({ sections }: { sections: Readonly<Record<string, string>> }): Plugin {
	let build: PwaBuild | undefined;
	return {
		name: "pwa-build",
		sharedDuringBuild: true,
		resolveId: (source) => (source === ID ? RESOLVED : undefined),
		load(id) {
			if (id !== RESOLVED) return undefined;
			const value: PwaBuild = build ?? { id: null, assets: "/assets/", shells: {} };
			return `export default ${JSON.stringify(value)};`;
		},
		generateBundle: {
			order: "post",
			handler(_options, bundle) {
				const { config } = this.environment;
				if (config.consumer !== "client") return;
				const root = `${config.root.replaceAll("\\", "/").replace(/\/$/, "")}/`;
				const outputs = Object.values(bundle);
				const modules = outputs.flatMap((output) => (output.type === "chunk" ? output.moduleIds : []));
				const shell = (folder: string) => {
					const inShell = (id: string) => isShellModule(sourceOf(id, root), folder);
					const linked = new Set(
						modules
							.filter(inShell)
							.flatMap((id) => this.getModuleInfo(id)?.importedIds ?? [])
							.filter((id) => /\.css\?url$/.test(id))
							.map((id) => sourceOf(id, root)),
					);
					const stylesheets = outputs
						.filter((output) => output.type === "asset" && isLinked(output, linked, root))
						.map((output) => output.fileName);
					return shellOf(bundle, inShell, stylesheets).map((file) => `${config.base}${file}`);
				};
				const hashed = Object.keys(bundle)
					.filter((file) => file.startsWith(`${config.build.assetsDir}/`))
					.sort();
				build = {
					id: createHash("sha256").update(hashed.join("\n")).digest("hex").slice(0, 12),
					assets: `${config.base}${config.build.assetsDir}/`,
					shells: Object.fromEntries(Object.entries(sections).map(([name, folder]) => [name, shell(folder)])),
				};
			},
		},
	};
}

/** Whether a source file (relative to the root, no query) is part of the shell of the section in `folder`. */
const isShellModule = (source: string, folder: string) =>
	source === ROOT_ROUTE ||
	source === `${folder}.tsx` ||
	(source.startsWith(`${folder}/`) && source.endsWith("/route.tsx"));

/** A module id as a source file relative to the root: forward slashes, no query (`?tsr-split=component`). */
const sourceOf = (id: string, root: string) => {
	const path = id.replaceAll("\\", "/").replace(/\?.*$/, "");
	return path.startsWith(root) ? path.slice(root.length) : path;
};

/** Whether an emitted file is one of the `linked` stylesheets (sources relative to the root). */
const isLinked = (asset: Rolldown.OutputAsset, linked: ReadonlySet<string>, root: string) =>
	asset.originalFileNames.length > 0
		? asset.originalFileNames.some((file) => linked.has(sourceOf(file, root)))
		: asset.names.some((name) => [...linked].some((source) => source.endsWith(`/${name}`)));

/**
 * The entry, the chunks holding a shell module and the stylesheets they link, with every chunk
 * and stylesheet those import statically, sorted.
 */
function shellOf(
	bundle: Rolldown.OutputBundle,
	inShell: (id: string) => boolean,
	stylesheets: ReadonlyArray<string>,
): string[] {
	const queue = [
		...Object.values(bundle)
			.filter(
				(output): output is Rolldown.OutputChunk =>
					output.type === "chunk" && ((output.isEntry && !output.isDynamicEntry) || output.moduleIds.some(inShell)),
			)
			.map((chunk) => chunk.fileName),
		...stylesheets,
	];
	const files = new Set<string>();
	while (queue.length > 0) {
		const file = queue.pop() as string;
		const output = bundle[file];
		if (files.has(file) || !output) continue;
		files.add(file);
		if (output.type === "chunk") queue.push(...output.imports, ...(output.viteMetadata?.importedCss ?? []));
	}
	return [...files].sort();
}
