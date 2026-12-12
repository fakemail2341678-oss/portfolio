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
	/** Per installable section, the ids of the server functions whose answers its worker keeps (decision 0472). */
	reads: Readonly<Record<string, ReadonlyArray<string>>>;
};

/** An installable section, for its worker (decisions 0470 and 0472). */
export type PwaSection = {
	/** Its folder in `src/routes`: its layouts are in its shell. */
	folder: string;
	/** Route files whose pages work offline: their chunks, and what those load of `loads`, join the shell. */
	routes?: ReadonlyArray<string>;
	/** Folders whose modules the shell's or an offline route's chunks load with `import()` (queries, Chaal's engine, Kharcha's dialogs). */
	loads?: ReadonlyArray<string>;
	/** Server functions (file and export) whose answers the worker keeps for when the network is gone. */
	reads?: ReadonlyArray<{ file: string; name: string }>;
};

const ID = "virtual:pwa-build";
const RESOLVED = `\0${ID}`;

/** The root route: every section's pages render inside it. */
const ROOT_ROUTE = "src/routes/__root.tsx";

/**
 * What the root loads with `import()` on a page's first visit in the browser: the session's
 * queries (its `beforeLoad`). Every shell has it, or the first page opened offline from a link
 * fails (decision 0472).
 */
const ROOT_LOADS = ["src/features/auth/queries.ts"];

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
 * keeps those, like a page's own files, the first time a page loads them. The `import()`s of
 * these chunks are followed only to the root's session queries, a section's offline routes and
 * the modules under its `loads` (decision 0472): following every one put 1,350 files in Chaal's
 * shell.
 *
 * A section's reads are server functions named by file and export: the build turns each into the
 * id the client calls and fails when the client's code has no such id. `everyRead` are read by
 * every section, before its own (the session: the root asks for it on every visit).
 *
 * Shared by every environment (`sharedDuringBuild`): the client's bundle is read when it is
 * written, and Nitro's environment, built after it, loads the module. Dev and tests get no build.
 */
export function pwaBuild({
	sections,
	everyRead = [],
}: {
	sections: Readonly<Record<string, PwaSection>>;
	everyRead?: PwaSection["reads"];
}): Plugin {
	let build: PwaBuild | undefined;
	return {
		name: "pwa-build",
		sharedDuringBuild: true,
		resolveId: (source) => (source === ID ? RESOLVED : undefined),
		load(id) {
			if (id !== RESOLVED) return undefined;
			const value: PwaBuild = build ?? { id: null, assets: "/assets/", shells: {}, reads: {} };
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
				const shell = ({ folder, routes = [], loads = [] }: PwaSection) => {
					const inShell = (id: string) => isShellModule(sourceOf(id, root), folder);
					const offline = (id: string) => routes.includes(sourceOf(id, root));
					const loaded = (chunk: Rolldown.OutputChunk) => {
						const facade = chunk.facadeModuleId ? sourceOf(chunk.facadeModuleId, root) : "";
						return (
							ROOT_LOADS.includes(facade) ||
							routes.includes(facade) ||
							loads.some((prefix) => facade.startsWith(`${prefix}/`))
						);
					};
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
					return shellOf(bundle, { inShell, offline, loaded }, stylesheets).map((file) => `${config.base}${file}`);
				};
				const code = outputs.map((output) => (output.type === "chunk" ? output.code : "")).join("\n");
				const reads = ({ reads = [] }: PwaSection) =>
					[...everyRead, ...reads].map(({ file, name }) => {
						const id = serverFnId(file, name);
						// The client calls a function by this id: one it doesn't hold was renamed, moved or is never called.
						if (!code.includes(id)) {
							throw new Error(`pwa-build: the client calls no server function ${name} in ${file} (decision 0472)`);
						}
						return id;
					});
				const hashed = Object.keys(bundle)
					.filter((file) => file.startsWith(`${config.build.assetsDir}/`))
					.sort();
				build = {
					id: createHash("sha256").update(hashed.join("\n")).digest("hex").slice(0, 12),
					assets: `${config.base}${config.build.assetsDir}/`,
					shells: Object.fromEntries(Object.entries(sections).map(([name, section]) => [name, shell(section)])),
					reads: Object.fromEntries(Object.entries(sections).map(([name, section]) => [name, reads(section)])),
				};
			},
		},
	};
}

/**
 * The id a production build gives a server function (TanStack Start's compiler, with no
 * `generateFunctionId`): a SHA-256 of its file relative to the root, with forward slashes on every
 * platform (`pathe`), and its handler's name. The build checks each one against the client's code.
 */
export const serverFnId = (file: string, name: string): string =>
	createHash("sha256").update(`${file}--${name}_createServerFn_handler`).digest("hex");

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
 * The entry, the chunks holding a shell module or an offline route's and the stylesheets they
 * link, with every chunk and stylesheet those import statically and the chunks they load later
 * that `loaded` takes (`await import()`: a page, a loader's queries, Chaal's engine), sorted.
 */
function shellOf(
	bundle: Rolldown.OutputBundle,
	modules: {
		inShell: (id: string) => boolean;
		offline: (id: string) => boolean;
		loaded: (chunk: Rolldown.OutputChunk) => boolean;
	},
	stylesheets: ReadonlyArray<string>,
): string[] {
	const chunks = Object.values(bundle).filter((output): output is Rolldown.OutputChunk => output.type === "chunk");
	const pick = (has: (chunk: Rolldown.OutputChunk) => boolean) => chunks.filter(has).map((chunk) => chunk.fileName);
	const roots = pick(
		(chunk) =>
			(chunk.isEntry && !chunk.isDynamicEntry) ||
			chunk.moduleIds.some((id) => modules.inShell(id) || modules.offline(id)),
	);
	return [...closure(bundle, [...roots, ...stylesheets], modules.loaded)].sort();
}

/** `files` with every chunk and stylesheet they import statically, and the chunks they load with `import()` that `follows` takes. */
function closure(
	bundle: Rolldown.OutputBundle,
	files: ReadonlyArray<string>,
	follows: (chunk: Rolldown.OutputChunk) => boolean,
): Set<string> {
	const queue = [...files];
	const found = new Set<string>();
	while (queue.length > 0) {
		const file = queue.pop() as string;
		const output = bundle[file];
		if (found.has(file) || !output) continue;
		found.add(file);
		if (output.type !== "chunk") continue;
		queue.push(...output.imports, ...(output.viteMetadata?.importedCss ?? []));
		for (const next of output.dynamicImports) {
			const chunk = bundle[next];
			if (chunk?.type === "chunk" && follows(chunk)) queue.push(next);
		}
	}
	return found;
}
