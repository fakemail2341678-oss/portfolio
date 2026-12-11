// The bundle sizes `scripts/check-bundle.ts --json=<file>` writes, and the comment a pull request
// gets from two of them (Task 57 of the audit plan, decision 0483). CI measures the pull request's
// base and its merge commit with the head's check-bundle.ts; .github/workflows/bundle-comment.yml
// renders the table with this file as it is on main and posts it. The JSON comes from a run that
// may hold a fork's code, so it is read as untrusted input: a size must be a finite number, a name
// must look like a route id or a font path, and anything else is dropped.

/** What `check-bundle.ts --json` writes, in kB gzip: every page's JavaScript, what each route adds on top of it, and each preloaded font. */
export type BundleSizes = {
	entry: number;
	routes: Record<string, number>;
	fonts: Record<string, number>;
	budgets: { entry: number; route: number; font: number };
};

/** The comment's first line: a hidden marker, so the comment can be recognised as this one. */
export const BUNDLE_COMMENT_MARKER = "<!-- bundle-sizes -->";

/** A change smaller than this (the precision the table prints) isn't listed. */
const MIN_CHANGE_KB = 0.05;
/** The most route rows the comment lists; the rest are counted. */
const MAX_ROUTES = 25;
/** A route id (`/_site/work/$slug`, `__root__`) or a font path (`@fontsource-variable/inter/files/…woff2`); never a backtick or a space. */
const NAME = /^[\w$@./()[\]+-]{1,200}$/;
const SHA = /^[0-9a-f]{7,40}$/;

const isSize = (value: unknown): value is number =>
	typeof value === "number" && Number.isFinite(value) && value >= 0 && value < 1e6;

const sizesOf = (value: unknown): Record<string, number> => {
	if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
	const sizes: Record<string, number> = {};
	for (const [name, size] of Object.entries(value)) {
		if (NAME.test(name) && isSize(size)) sizes[name] = size;
	}
	return sizes;
};

/** Reads a `check-bundle.ts --json` file's text; `undefined` when it isn't one (missing entry or budgets). */
export function parseBundleSizes(text: string): BundleSizes | undefined {
	let data: unknown;
	try {
		data = JSON.parse(text);
	} catch {
		return undefined;
	}
	if (typeof data !== "object" || data === null) return undefined;
	const { entry, routes, fonts, budgets } = data as Record<string, unknown>;
	if (!isSize(entry) || typeof budgets !== "object" || budgets === null) return undefined;
	const { entry: entryBudget, route, font } = budgets as Record<string, unknown>;
	if (!isSize(entryBudget) || !isSize(route) || !isSize(font)) return undefined;
	return {
		entry,
		routes: sizesOf(routes),
		fonts: sizesOf(fonts),
		budgets: { entry: entryBudget, route, font },
	};
}

const kb = (value: number | undefined) => (value === undefined ? "–" : `${value.toFixed(1)} kB`);

const change = (base: number | undefined, head: number | undefined): string => {
	if (base === undefined) return "new";
	if (head === undefined) return "removed";
	const delta = head - base;
	if (Math.abs(delta) < MIN_CHANGE_KB) return "0";
	const sign = delta > 0 ? "+" : "−";
	const percent = base > 0 ? ` (${sign}${Math.abs((delta / base) * 100).toFixed(1)}%)` : "";
	return `${sign}${Math.abs(delta).toFixed(1)} kB${percent}`;
};

const over = (head: number | undefined, budget: number) => (head !== undefined && head > budget ? " **over**" : "");

type Row = { name: string; base: number | undefined; head: number | undefined };

/** The names in either side whose size changed by at least MIN_CHANGE_KB, appeared or went, the largest change first. */
const changedRows = (base: Record<string, number>, head: Record<string, number>): Row[] =>
	[...new Set([...Object.keys(base), ...Object.keys(head)])]
		.map((name) => ({ name, base: base[name], head: head[name] }))
		.filter(({ base, head }) => base === undefined || head === undefined || Math.abs(head - base) >= MIN_CHANGE_KB)
		.sort((a, b) => Math.abs((b.head ?? 0) - (b.base ?? 0)) - Math.abs((a.head ?? 0) - (a.base ?? 0)));

const table = (rows: Row[], budget: number): string[] => [
	"| | Base | Head | Change |",
	"| --- | ---: | ---: | ---: |",
	...rows.map(
		({ name, base, head }) =>
			`| \`${name}\` | ${kb(base)} | ${kb(head)}${over(head, budget)} | ${change(base, head)} |`,
	),
];

/**
 * The pull request comment: every page's JavaScript, the routes and preloaded fonts that changed, in
 * kB gzip. `base` is undefined when the base build left no sizes (it failed or was cancelled).
 */
export function bundleComment(
	base: BundleSizes | undefined,
	head: BundleSizes,
	shas: { base?: string; head?: string } = {},
): string {
	const sha = (value: string | undefined) => (value && SHA.test(value) ? ` (\`${value.slice(0, 7)}\`)` : "");
	const lines = [
		BUNDLE_COMMENT_MARKER,
		"### Bundle sizes",
		"",
		base
			? `kB gzip, from \`node scripts/check-bundle.ts\` on the base${sha(shas.base)} and on this pull request${sha(shas.head)} merged into it.`
			: `kB gzip, from \`node scripts/check-bundle.ts\` on this pull request${sha(shas.head)} merged into its base. The base build left no sizes, so nothing is compared.`,
		"",
		"| | Base | Head | Change |",
		"| --- | ---: | ---: | ---: |",
		`| Every page's JavaScript (budget ${head.budgets.entry} kB) | ${kb(base?.entry)} | ${kb(head.entry)}${over(head.entry, head.budgets.entry)} | ${base ? change(base.entry, head.entry) : "–"} |`,
	];

	const routes = changedRows(base?.routes ?? {}, head.routes);
	lines.push("", `**Routes**: what each adds on top of every page's JavaScript (budget ${head.budgets.route} kB).`, "");
	if (!base) lines.push(`${Object.keys(head.routes).length} routes measured.`);
	else if (routes.length === 0) lines.push("No route changed by 0.1 kB or more.");
	else {
		lines.push(...table(routes.slice(0, MAX_ROUTES), head.budgets.route));
		if (routes.length > MAX_ROUTES) lines.push("", `And ${routes.length - MAX_ROUTES} more routes changed.`);
	}

	const fonts = base ? changedRows(base.fonts, head.fonts) : [];
	if (fonts.length > 0) {
		lines.push("", `**Preloaded fonts** that changed (budget ${head.budgets.font} kB a file).`, "");
		lines.push(...table(fonts, head.budgets.font));
	}
	return `${lines.join("\n")}\n`;
}
