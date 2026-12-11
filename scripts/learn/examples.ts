/**
 * Whether `/dev/examples` is complete (Part 9 Task 109a, decision 0317): every module of the shared
 * client code has a working page there, or a reason here why its page is elsewhere. A module is a
 * folder of `src/components` or `src/lib` (or a file directly in them) and a hook of `src/hooks`.
 *
 * A page shows a module when the page's route file, or the `src/features/dev/` code it imports,
 * reaches one of the module's files through imports of shared code: the forms page renders
 * `PhoneField`, so it shows `src/components/forms` and what that imports.
 * `tests/unit/dev-examples.test.ts` checks the list against the source both ways.
 */
import type { Tree } from "../standard/tree.ts";
import { resolve } from "./reference.ts";

/** The module of a file of the shared client code, or undefined for any other file. */
export function moduleOf(file: string): string | undefined {
	if (!/\.tsx?$/.test(file) || /\.(stories|test)\.tsx?$/.test(file) || file.endsWith(".d.ts")) return undefined;
	const match = /^src\/(components|lib|hooks)\/(.+)$/.exec(file);
	if (!match || file.startsWith("src/components/ui/")) return undefined;
	const [, root, rest = ""] = match;
	const parts = rest.split("/");
	const name = root === "hooks" || parts.length === 1 ? (parts.at(-1) ?? "").replace(/\.tsx?$/, "") : parts[0];
	return `src/${root}/${name}`;
}

/** The example page a route file belongs to (`src/routes/dev/examples/<slug>…`), or undefined. */
export function exampleOf(file: string): string | undefined {
	const slug = /^src\/routes\/dev\/examples\/([a-z-]+)(\/|\.tsx$)/.exec(file)?.[1];
	return slug && slug !== "index" && slug !== "route" ? slug : undefined;
}

/**
 * Modules with no page under /dev/examples, and where they are seen instead. Each one is checked:
 * a module that gets a page leaves this list (the test fails until it does).
 */
export const NO_EXAMPLE: Readonly<Record<string, string>> = {
	"src/components/app-header": "the site's header: every public page and the /apps pages",
	"src/components/auth-shell": "the sign-in frame: /login, /register and the products' sign-in pages",
	"src/components/brand": "the logo and name in every shell's header",
	"src/hooks/use-list-page": "CrudListPage's state: Test CRUD's list at /admin/test-crud",
	"src/hooks/use-return-focus":
		"the kit's overlays give the focus back through it: every dialog of /dev/examples/components",
	"src/hooks/use-rev-refresh": "a product's change counter: Kharcha's and Taskline's pages refresh through it",
	"src/hooks/use-section-brand": "a branded section's look: the portfolio and the products",
	"src/hooks/use-sign-out":
		"signing out: every shell's user menu and palette (the admin, the account page, the products)",
	"src/hooks/use-sortable-groups": "drags between several lists (decision 0394): Taskline's board and backlog", // @taskline
	"src/lib/ads": "Marquee's browsing pages only (decision 0301)",
	"src/lib/auth-client": "Better Auth in the browser: /login, /register and /account",
	"src/lib/changed-fields": "server code that names what a write changed: the audit log at /admin/audit",
	"src/lib/dev-routes": "the switch that serves /dev at all: every page here depends on it",
	"src/lib/fonts": "the fonts each page preloads: every page's <head>",
	"src/lib/guests": "guest sessions: the /apps pages",
	"src/lib/motion":
		"the reader's reduce-motion choice (decision 0477): the account page sets it, scripts that move things (the rail's scroll) read it",
	"src/lib/roving-focus":
		"Shift+Tab out of a Radix roving group in Firefox (decision 0407): the kit's tabs, radio and toggle groups",
	"src/lib/push":
		"web push needs a product's service worker and the VAPID keys: Taskline's and Kharcha's notification settings",
	"src/lib/pwa": "an installable section's service worker (decision 0470): registered in a build only, never in dev",
	"src/lib/section-brand": "a branded section's look: the portfolio and the products",
	"src/lib/sortable-groups": "the order a drag between lists keeps (decision 0394): Taskline's board and backlog", // @taskline
	"src/lib/session-scope": "routes that skip the session: the root route and /api",
	"src/lib/stylesheet": "a section's own stylesheet (decision 0433): the portfolio's and each product's layout",
	"src/lib/zod": "the jitless Zod that `zod` resolves to (decision 0086): every schema",
};

/** Every module of the shared client code and the example pages that show it (none for some). */
export function exampleCoverage(tree: Tree): Map<string, string[]> {
	const files = new Set(tree.files);
	const imports = (file: string) =>
		[...tree.read(file).matchAll(/(?:from|import\()\s*"([^"]+)"/g)]
			.map((match) => resolve(file, match[1] ?? "", files))
			.filter((target): target is string => !!target);
	const coverage = new Map<string, Set<string>>();
	for (const file of tree.files) {
		const module = moduleOf(file);
		if (module && !coverage.has(module)) coverage.set(module, new Set());
	}
	for (const file of tree.files) {
		const slug = exampleOf(file);
		if (!slug) continue;
		const seen = new Set<string>();
		const next = [file];
		while (next.length) {
			const current = next.pop() ?? "";
			if (seen.has(current)) continue;
			seen.add(current);
			for (const target of imports(current))
				if (moduleOf(target) || target.startsWith("src/features/dev/")) next.push(target);
		}
		for (const reached of seen) {
			const module = moduleOf(reached);
			if (module) coverage.get(module)?.add(slug);
		}
	}
	return new Map([...coverage].sort().map(([module, slugs]) => [module, [...slugs].sort()]));
}
