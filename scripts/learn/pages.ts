/**
 * "This page", the devtools' panel for the route on screen (Part 9 Task 109a, decision 0317): for
 * each route of the tree, its file, the feature folders it renders, what its loader reads, what its
 * `beforeLoad` checks (the permission among it) and the guide that explains it. Read from the source
 * as text, like the rest of the Learn page, and served by `vite/learn-plugin.ts` as
 * `virtual:learn-pages` to the dev client only.
 */
import type { Tree } from "../standard/tree.ts";

/** One route of the tree, as the panel shows it. */
export type RoutePage = {
	/** The route's id, as the router has it (`__root__`, `/_admin/admin/users/`). */
	id: string;
	/** The route file. */
	file: string;
	/** The feature folders the route imports (`src/features/rbac`), statically or in its loader. */
	features: string[];
	/** What the loader reads: its query options and loaders (`usersListQueryOptions`, `listLoader`). */
	queries: string[];
	/** The calls in `beforeLoad` that check the visitor (`assertRoutePermission`, `getAdminAccess`). */
	guards: string[];
	/** The permissions it asks for (`users:read`). */
	permissions: string[];
	/** The guide that explains the page. */
	guide: string;
};

/** The generated route tree: the router's ids and the files they come from. */
export const ROUTE_TREE_FILE = "src/routeTree.gen.ts";

/** The route ids of the tree and their files, read from the generated route tree. */
export function routeFiles(tree: Tree): Map<string, string> {
	const text = tree.read(ROUTE_TREE_FILE);
	const fileOf = new Map<string, string>();
	for (const match of text.matchAll(/import \{ Route as (\w+)Import \} from '\.\/routes\/([^']+)'/g))
		fileOf.set(match[1] ?? "", match[2] ?? "");
	const ids = new Map<string, string>();
	const byId = /export interface FileRoutesById \{([^}]*)\}/.exec(text)?.[1] ?? "";
	for (const match of byId.matchAll(/'?([^'\s:]+)'?: typeof (\w+)/g)) {
		const name = (match[2] ?? "").replace(/(Import|WithChildren)$/, "");
		const relative = fileOf.get(name);
		if (!relative) continue;
		const base = `src/routes/${relative}`;
		const file = [`${base}.tsx`, `${base}.ts`].find((candidate) => tree.files.includes(candidate));
		if (file) ids.set(match[1] ?? "", file);
	}
	return ids;
}

/** The text of a route option (`loader`, `beforeLoad`): from its key to the next option of the route. */
export function optionText(source: string, option: string): string {
	const start = source.search(new RegExp(`^\\t(async\\s+)?${option}\\b`, "m"));
	if (start < 0) return "";
	const rest = source.slice(start + 1);
	const end = rest.search(/^\t[A-Za-z.]|^\}\)/m);
	return end < 0 ? rest : rest.slice(0, end);
}

/** The feature folder of an import path: `@/features/taskline/board/search` is `src/features/taskline/board`. */
function featureFolder(path: string): string {
	const parts = path.replace(/^@\//, "src/").split("/");
	const cut = parts.findIndex((part, index) => index > 2 && ["components", "hooks", "lib"].includes(part));
	const folder = cut > 0 ? parts.slice(0, cut) : parts.slice(0, -1);
	return folder.join("/");
}

/** Calls in a guard that are not checks: redirects, error tests, URLs. */
const NOT_GUARDS = new Set(["redirect", "isAppError", "isNotFound", "notFound", "localizeHref", "setErrorStatus"]);

/** A route file's page, without its guide. */
function readPage(id: string, file: string, source: string): Omit<RoutePage, "guide"> {
	const features = new Set<string>();
	for (const match of source.matchAll(/(?:from|import\()\s*"(@\/features\/[^"]+)"/g))
		features.add(featureFolder(match[1] ?? ""));
	const loader = optionText(source, "loader");
	const queries = new Set<string>();
	for (const match of loader.matchAll(/\b(\w+QueryOptions|load[A-Z]\w*|listLoader)\b/g)) queries.add(match[1] ?? "");
	const named = /^loader:\s*(\w+),?\s*$/m.exec(loader.trim())?.[1];
	if (named) queries.add(named);
	const beforeLoad = optionText(source, "beforeLoad");
	const guards = new Set<string>();
	for (const match of beforeLoad.matchAll(/\b([a-z]\w*)\(/g))
		if (!NOT_GUARDS.has(match[1] ?? "")) guards.add(match[1] ?? "");
	const permissions = [...beforeLoad.matchAll(/"([a-z-]+:[a-z-]+)"/g)].map((match) => match[1] ?? "");
	return { id, file, features: [...features].sort(), queries: [...queries], guards: [...guards], permissions };
}

/**
 * The guide of a route, by the longest prefix of its file: the products and layers have their own,
 * the /dev pages theirs. A route that matches none takes its feature's guide when one exists
 * (`docs/guides/<feature>.md`), else the guide for routes.
 */
export const PAGE_GUIDES: ReadonlyArray<readonly [prefix: string, guide: string]> = [
	["src/routes/__root", "docs/guides/architecture.md"],
	["src/routes/_taskline", "docs/guides/taskline.md"], // @taskline
	["src/routes/_admin/admin/taskline", "docs/guides/taskline.md"], // @taskline
	["src/routes/_marquee", "docs/guides/marquee.md"], // @marquee
	["src/routes/_admin/admin/marquee", "docs/guides/marquee.md"], // @marquee
	["src/routes/_chaal", "docs/guides/chaal.md"], // @chaal
	["src/routes/_admin/admin/chaal", "docs/guides/chaal.md"], // @chaal
	["src/routes/_kharcha", "docs/guides/kharcha.md"], // @kharcha
	["src/routes/_admin/admin/kharcha", "docs/guides/kharcha.md"], // @kharcha
	["src/routes/_apps", "docs/guides/apps.md"], // @apps
	["src/routes/_admin/admin/apps", "docs/guides/apps.md"], // @apps
	["src/routes/f/", "docs/guides/apps.md"], // @apps
	["src/routes/l/", "docs/guides/apps.md"], // @apps
	["src/routes/_site", "docs/guides/portfolio.md"], // @portfolio
	["src/routes/_admin/admin/portfolio", "docs/guides/portfolio.md"], // @portfolio
	["src/routes/_admin/admin/test-crud", "docs/guides/crud.md"],
	["src/routes/_admin/admin/users", "docs/guides/rbac.md"],
	["src/routes/_admin/admin/roles", "docs/guides/rbac.md"],
	["src/routes/_admin/admin/audit", "docs/guides/observability.md"],
	["src/routes/_admin/admin/media", "docs/guides/attachments.md"],
	["src/routes/_admin", "docs/guides/design-system.md"],
	["src/routes/_auth", "docs/guides/rbac.md"],
	["src/routes/_authed", "docs/guides/rbac.md"],
	["src/routes/_public/reset-password", "docs/guides/rbac.md"],
	["src/routes/_public/verify-email", "docs/guides/rbac.md"],
	["src/routes/dev/test-crud", "docs/guides/crud.md"],
	["src/routes/dev/learn", "docs/guides/conventions.md"],
	["src/routes/dev", "docs/guides/conventions.md"],
	["src/routes/robots", "docs/guides/seo.md"],
	["src/routes/sitemap", "docs/guides/seo.md"],
	["src/routes/api", "docs/guides/routing-data.md"],
];

/** The guide for a /dev/examples page: the one its entry in the registry names. */
function exampleGuides(tree: Tree): Map<string, string> {
	const registry = "src/features/dev/examples/lib/registry.ts";
	const guides = new Map<string, string>();
	if (!tree.files.includes(registry)) return guides;
	for (const match of tree.read(registry).matchAll(/slug: "([a-z-]+)",[\s\S]*?guide: "([^"]+)"/g))
		guides.set(match[1] ?? "", match[2] ?? "");
	return guides;
}

/** The guide of a route file. */
export function pageGuide(
	page: Omit<RoutePage, "guide">,
	examples: ReadonlyMap<string, string>,
	guides: ReadonlySet<string>,
): string {
	const example = /^src\/routes\/dev\/examples\/([a-z-]+)/.exec(page.file)?.[1];
	const fromExample = example ? examples.get(example) : undefined;
	if (fromExample) return fromExample;
	let best: readonly [string, string] | undefined;
	for (const entry of PAGE_GUIDES)
		if (page.file.startsWith(entry[0]) && (!best || entry[0].length > best[0].length)) best = entry;
	if (best) return best[1];
	const feature = page.features[0]?.split("/")[2];
	const own = feature ? `docs/guides/${feature}.md` : undefined;
	return own && guides.has(own) ? own : "docs/guides/routing-data.md";
}

/** Every route of the tree, in the tree's order. */
export function buildPages(tree: Tree): RoutePage[] {
	if (!tree.files.includes(ROUTE_TREE_FILE)) return [];
	const examples = exampleGuides(tree);
	const guides = new Set(tree.files.filter((file) => file.startsWith("docs/guides/")));
	return [...routeFiles(tree)].map(([id, file]) => {
		const page = readPage(id, file, tree.read(file));
		return { ...page, guide: pageGuide(page, examples, guides) };
	});
}
