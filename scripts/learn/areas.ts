/**
 * Which folders the Learn page's reference covers, and the guide that explains each. The reference
 * lists every export of these folders; the standard's `documented-export` rule wants a comment above
 * each of them, so the reference always has something to say (decision 0316).
 */

/** The folders of the reference: every shared folder of the source, the tests' helpers and the scripts. */
export const REFERENCE_FOLDERS = [
	"src/lib/",
	"src/hooks/",
	"src/components/",
	"src/middleware/",
	"src/server/db/",
	"src/server/http/",
	"tests/utils/",
	"scripts/",
] as const;

/** Inside the reference's folders but not in it: vendored shadcn files, tables (each feature's), templates. */
export const REFERENCE_SKIPPED = ["src/components/ui/", "src/server/db/schema/", "scripts/templates/"] as const;

/** Whether a file is in the reference: code (not a story, test or declaration) under its folders. */
export function inReference(file: string): boolean {
	return (
		/\.tsx?$/.test(file) &&
		!/\.(stories|test)\.tsx?$/.test(file) &&
		!file.endsWith(".d.ts") &&
		REFERENCE_FOLDERS.some((folder) => file.startsWith(folder)) &&
		!REFERENCE_SKIPPED.some((folder) => file.startsWith(folder))
	);
}

/** The guide for a file: the longest prefix below that matches. Every guide named here exists (a test checks). */
export const AREA_GUIDES: ReadonlyArray<readonly [prefix: string, guide: string]> = [
	["src/lib/list", "docs/guides/search-filters-masking.md"],
	["src/hooks/use-list", "docs/guides/search-filters-masking.md"],
	["src/hooks/use-feed", "docs/guides/search-filters-masking.md"],
	["src/lib/crud", "docs/guides/state.md"],
	["src/components/crud", "docs/guides/crud.md"],
	["src/lib/stores", "docs/guides/state.md"],
	["src/lib/tanstack-db", "docs/guides/state.md"],
	["src/lib/query", "docs/guides/routing-data.md"],
	["src/lib/errors", "docs/guides/routing-data.md"],
	["src/lib/validation", "docs/guides/forms.md"],
	["src/lib/i18n", "docs/guides/i18n.md"],
	["src/lib/seo", "docs/guides/seo.md"],
	["src/lib/structured-data", "docs/guides/seo.md"],
	["src/lib/observability", "docs/guides/observability.md"],
	["src/lib/http", "docs/guides/security.md"],
	["src/lib/safe-html", "docs/guides/security.md"],
	["src/lib/env", "docs/guides/deployment.md"],
	["src/lib/auth-client", "docs/guides/rbac.md"],
	["src/lib/session", "docs/guides/rbac.md"],
	["src/lib/guests", "docs/guides/apps.md"], // @apps
	["src/lib/shortcuts", "docs/guides/design-system.md"],
	["src/lib", "docs/guides/conventions.md"],
	["src/hooks", "docs/guides/state.md"],
	["src/components/data-table", "docs/guides/tables-filters.md"],
	["src/components/filters", "docs/guides/tables-filters.md"],
	["src/components/forms", "docs/guides/forms.md"],
	["src/components/errors", "docs/guides/routing-data.md"],
	["src/components", "docs/guides/design-system.md"],
	["src/middleware/auth", "docs/guides/rbac.md"],
	["src/middleware/csrf", "docs/guides/security.md"],
	["src/middleware/security-headers", "docs/guides/security.md"],
	["src/middleware/logging", "docs/guides/observability.md"],
	["src/middleware/sentry", "docs/guides/observability.md"],
	["src/middleware/apps", "docs/guides/apps.md"], // @apps
	["src/middleware/taskline", "docs/guides/taskline.md"], // @taskline
	["src/middleware/marquee", "docs/guides/marquee.md"], // @marquee
	["src/middleware/chaal", "docs/guides/chaal.md"], // @chaal
	["src/middleware/kharcha", "docs/guides/kharcha.md"], // @kharcha
	["src/middleware", "docs/guides/routing-data.md"],
	["src/server/db", "docs/guides/database.md"],
	["src/server/http", "docs/guides/routing-data.md"],
	["tests/utils", "docs/guides/testing.md"],
	["scripts/standard", "docs/guides/conventions.md"],
	["scripts/learn", "docs/guides/conventions.md"],
	["scripts/seed", "docs/guides/database.md"],
	["scripts/db-", "docs/guides/database.md"],
	["scripts/lib/portfolio", "docs/guides/portfolio.md"], // @portfolio
	["scripts/gates", "docs/guides/testing.md"],
	["scripts/test-", "docs/guides/testing.md"],
	["scripts/coverage", "docs/guides/testing.md"],
	["scripts/new-feature", "docs/guides/crud.md"],
	["scripts/strip-demo", "docs/guides/new-project.md"],
	["scripts", "docs/guides/deployment.md"],
];

/** The guide for a file of the reference. */
export function guideOf(file: string): string {
	let best: readonly [string, string] | undefined;
	for (const entry of AREA_GUIDES)
		if (file.startsWith(entry[0]) && (!best || entry[0].length > best[0].length)) best = entry;
	return best?.[1] ?? "docs/guides/conventions.md";
}
