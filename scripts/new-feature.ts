/**
 * pnpm new:feature <name> [--title "Projects"] [--title-ne "परियोजनाहरू"] [--public] [--localized] [--no-build]
 * pnpm new:feature <module> --in <product> [--title "Saved views"] [--title-ne "…"] [--no-build]
 *
 * Generates an admin CRUD section in the CRUD standard's shape (docs/guides/crud.md,
 * decision 0173): table + migration, the URL contract, schemas and DTOs, keys,
 * queries and mutations, columns, filters, a palette command, the list, form and
 * detail components, guarded server functions on `withServices`, repository and
 * service (audited creates, edits and deletes), thin routes, messages in both
 * languages, stories with their mocks, a PGlite test, and the entries shared lists
 * need (at their `// @new-feature:<slot>` lines). The result passes every gate as
 * generated.
 *
 * - `--public`: a slug and a "published" switch, public list and detail pages under
 *   `_public` (seo()/listSeo(), in the sitemap), read without signing in.
 * - `--localized`: the title and summary are typed in both languages (`{ en, ne }`,
 *   LocalizedField), shown in the reader's language.
 * - `--in <product>`: a module of Taskline, Marquee, Chaal or Kharcha instead (decision 0314):
 *   `src/features/<product>/<module>/`, its server module, `src/functions/<product>/<module>.ts`
 *   on the product's guards, a table with the product's prefix and its migration
 *   (`NNNN_<product>_<module>.sql`), the page `/app/<product>/<module>` in the product's shell,
 *   messages, a story, and a PGlite test that is the module's access matrix. Each row
 *   belongs to the user who made it. The products' differences are one table,
 *   PRODUCT_HOSTS in scripts/lib/feature-templates.ts.
 *
 * It refuses to run with uncommitted changes to tracked files, and on any failure
 * puts the tree back (`git checkout -- .`, and `git clean` on the files it created).
 * Templates live in scripts/templates/feature and scripts/templates/module: paths and
 * contents use the tokens below, `{{#flag}}…{{/flag}}` / `{{^flag}}…{{/flag}}` sections
 * keep text with or without a flag, and `*.public.tpl` files exist only with --public.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
	featureNames,
	moduleNames,
	PRODUCT_HOSTS,
	type ProductModuleHost,
	type ProductName,
	productNames,
	renderTemplates,
	withIcon,
} from "./lib/feature-templates.ts";
import { MIGRATIONS_DIR, recordShipped, SHIPPED_FILE } from "./lib/migrations.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const templates = path.join(root, "scripts/templates/feature");
const moduleTemplates = path.join(root, "scripts/templates/module");

/** Files this run created and shared files it changed: what a failure puts back. */
const created: string[] = [];
let touchedTree = false;

const rollback = () => {
	if (!touchedTree) return;
	console.error("new:feature: putting the tree back");
	spawnSync("git", ["checkout", "--", "."], { cwd: root, stdio: "inherit" });
	const generated = created.filter((file) => existsSync(path.join(root, file)));
	if (generated.length > 0) spawnSync("git", ["clean", "-fdq", "--", ...generated], { cwd: root, stdio: "inherit" });
	// Migrations drizzle-kit wrote for this feature: only the untracked files this run made, not
	// someone's own uncommitted migration (the start allows untracked files).
	const made = untrackedIn("drizzle").filter((file) => !untrackedBefore.has(file));
	if (made.length > 0) spawnSync("git", ["clean", "-fq", "--", ...made], { cwd: root, stdio: "inherit" });
};

/** The untracked files under `folder`, as git names them. */
function untrackedIn(folder: string): string[] {
	const listed = spawnSync("git", ["ls-files", "--others", "--exclude-standard", "--", folder], {
		cwd: root,
		encoding: "utf8",
	});
	return listed.stdout.split("\n").filter(Boolean);
}
const untrackedBefore = new Set(untrackedIn("drizzle"));

// A throw once files are written (a template helper, a list that no longer parses) puts the tree
// back as `fail` does: the header promises a restore on any failure.
process.on("uncaughtException", (error) => {
	console.error(error);
	rollback();
	process.exit(1);
});

const fail = (message: string): never => {
	console.error(`new:feature: ${message}`);
	rollback();
	process.exit(1);
};

// ---------------------------------------------------------------------------
// Arguments and names
// ---------------------------------------------------------------------------

const args = process.argv.slice(2);
const option = (flag: string) => {
	const index = args.indexOf(flag);
	if (index === -1) return undefined;
	const value = args[index + 1];
	if (!value || value.startsWith("--")) fail(`${flag} needs a value`);
	args.splice(index, 2);
	return value;
};
const titleOption = option("--title");
const titleNeOption = option("--title-ne");
const productOption = option("--in");
const flags = { public: args.includes("--public"), localized: args.includes("--localized") };
const build = !args.includes("--no-build");
const name = args.find((arg) => !arg.startsWith("--"));

if (!name) {
	fail(
		'usage: pnpm new:feature <name> [--title "Projects"] [--title-ne "…"] [--public] [--localized] [--no-build]\n' +
			'       pnpm new:feature <module> --in <product> [--title "Saved views"] [--title-ne "…"] [--no-build]',
	);
}
const feature = name as string;
if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(feature))
	fail(`"${feature}" must be kebab-case, e.g. "projects" or "event-logs"`);

const read = (file: string) => readFileSync(path.join(root, file), "utf8");
const write = (file: string, content: string) => {
	mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
	writeFileSync(path.join(root, file), content);
};
const git = (...gitArgs: string[]) => spawnSync("git", gitArgs, { cwd: root, encoding: "utf8" });

const status = git("status", "--porcelain", "--untracked-files=no");
if (status.status !== 0) fail("needs a git checkout (it restores the tree with git if anything fails)");
if (status.stdout.trim() !== "") fail("commit or stash your changes first: a failed run restores the tree with git");

// ---------------------------------------------------------------------------
// Helpers both kinds use
// ---------------------------------------------------------------------------

const changed = new Set<string>();

/** Writes the rendered templates, refusing to overwrite anything. */
const writeFiles = (files: ReadonlyArray<{ target: string; content: string }>) => {
	for (const { target } of files) if (existsSync(path.join(root, target))) fail(`${target} already exists`);
	touchedTree = true;
	for (const { target, content } of files) {
		created.push(target);
		write(target, content);
	}
};

/** A name from the command line, matched as itself inside a regular expression (CodeQL js/regex-injection, 0425). */
const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Entries in a shared list, above its `// @new-feature:<slot>` line, at that line's indent. */
const insert = (file: string, slot: string, lines: ReadonlyArray<string>) => {
	const content = read(file);
	const match = new RegExp(`^([\\t ]*)// @new-feature:${literal(slot)}$`, "m").exec(content);
	if (!match) fail(`${file} has no "// @new-feature:${slot}" line`);
	const indent = match?.[1] ?? "";
	const block = lines.map((line) => (line ? `${indent}${line}` : line)).join("\n");
	const at = match?.index ?? 0;
	write(file, `${content.slice(0, at)}${block}\n${content.slice(at)}`);
	changed.add(file);
};
/** An import at the top of the file; Biome sorts it into place. */
const addImport = (file: string, line: string) => {
	write(file, `${line}\n${read(file)}`);
	changed.add(file);
};

/** Messages appended to both files, same keys: [English, Nepali]. */
const addMessages = (messages: Record<string, [string, string]>) => {
	for (const [index, locale] of ["en", "ne"].entries()) {
		const file = `messages/${locale}.json`;
		const content = read(file);
		const existing = JSON.parse(content) as Record<string, string>;
		const clash = Object.keys(messages).find((key) => key in existing);
		if (clash) fail(`${file} already has "${clash}"`);
		const end = content.lastIndexOf("\n}");
		const entries = Object.entries(messages).map(
			([key, values]) => `\t${JSON.stringify(key)}: ${JSON.stringify(values[index])}`,
		);
		write(file, `${content.slice(0, end)},\n${entries.join(",\n")}${content.slice(end)}`);
		changed.add(file);
	}
};

const run = (label: string, command: string, commandArgs: string[], env: Record<string, string> = {}) => {
	console.log(`new:feature: ${label}`);
	const result = spawnSync(command, commandArgs, { cwd: root, stdio: "inherit", env: { ...process.env, ...env } });
	if (result.status !== 0) fail(`${label} failed`);
};
const node = process.execPath;

/** The migration (named `migration`), formatting, the messages' compile and, unless --no-build, the route tree. */
const finish = (migration: string) => {
	// drizzle-kit only diffs the schema against drizzle/ here; it never connects, so any URL will do.
	run("generating the migration", node, ["node_modules/drizzle-kit/bin.cjs", "generate", "--name", migration], {
		DATABASE_URL: process.env.DATABASE_URL || "postgresql://user:password@localhost:5432/new_feature",
	});
	// It is final as written: columns added later come in a migration of their own (decision 0315).
	const shipped = recordShipped(path.join(root, MIGRATIONS_DIR), path.join(root, SHIPPED_FILE), (name) =>
		name.endsWith(`_${migration}.sql`),
	);
	console.log(`new:feature: recorded ${shipped.join(", ") || "no migration"} in ${SHIPPED_FILE}`);
	// drizzle/ too: drizzle-kit writes its JSON snapshots in its own style.
	run("formatting", node, [
		"node_modules/@biomejs/biome/bin/biome",
		"check",
		"--write",
		...created,
		...changed,
		"drizzle",
	]);
	run("compiling messages", node, [
		"node_modules/@inlang/paraglide-js/bin/run.js",
		"compile",
		"--project",
		"./project.inlang",
		"--output-structure",
		"locale-modules",
		"--silent",
	]);
	if (build) {
		run("building (regenerates the route tree)", node, ["node_modules/vite/bin/vite.js", "build"], {
			VITE_APP_TITLE: process.env.VITE_APP_TITLE || "App",
			VITE_SITE_URL: process.env.VITE_SITE_URL || "http://localhost:3000",
		});
	}
};

// ---------------------------------------------------------------------------
// A core feature (an admin section)
// ---------------------------------------------------------------------------

const RESERVED = new Set([
	"admin",
	"api",
	"apps",
	"auth",
	"audit",
	"attachments",
	"dev",
	"new",
	"rbac",
	"roles",
	"users",
	"test-crud",
	// Paths of other pages (a --public feature lives at /<name>).
	"account",
	"forgot-password",
	"health",
	"login",
	"register",
	"reset-password",
	"sign-in-code",
	"verify-email",
	"about",
	"contact",
	"journal",
	"work",
]);

function makeFeature() {
	const names = featureNames(feature, titleOption, titleNeOption);
	if (RESERVED.has(feature)) fail(`"${feature}" is already used by the app`);
	if (existsSync(path.join(root, "src/features", feature))) fail(`src/features/${feature} already exists`);
	if (new RegExp(`^\\s*"?${literal(feature)}"?: \\[`, "m").test(read("src/features/rbac/lib/permissions.ts"))) {
		fail(`the permission catalog already has "${feature}"`);
	}
	// Files only: apps keep their tables in a subfolder (src/server/db/schema/apps/).
	const schemaFiles = readdirSync(path.join(root, "src/server/db/schema"), { withFileTypes: true })
		.filter((entry) => entry.isFile())
		.map((entry) => entry.name);
	for (const file of schemaFiles) {
		if (new RegExp(`export const ${literal(names.camel)}\\b`).test(read(`src/server/db/schema/${file}`))) {
			fail(`src/server/db/schema/${file} already exports "${names.camel}"`);
		}
	}

	// 1. Files from the templates
	writeFiles(renderTemplates(templates, names, flags));

	// 2. Entries in shared lists, above each `// @new-feature:<slot>` line
	const { name: n, snake: s, camel: c, Pascal: P } = names;
	const ACTIONS = ["read", "create", "update", "delete"];
	insert("src/server/db/schema/index.ts", "schema", [`export * from "./${n}";`]);
	insert("src/features/rbac/lib/permissions.ts", "permissions", [
		`"${n}": ${JSON.stringify(ACTIONS).replaceAll(",", ", ")},`,
	]);
	insert("src/features/rbac/labels.ts", "resource-labels", [`"${n}": m.perm_resource_${s},`]);
	insert(
		"src/features/rbac/labels.ts",
		"permission-labels",
		ACTIONS.map((action) => `"${n}:${action}": m.perm_${s}_${action},`),
	);
	insert(
		"src/features/audit/schema.ts",
		"audit-actions",
		["create", "update", "delete"].map((a) => `"${n}.${a}",`),
	);
	insert("src/features/audit/schema.ts", "audit-targets", [`"${n}",`]);
	insert(
		"src/features/audit/labels.ts",
		"audit-action-labels",
		["create", "update", "delete"].map((action) => `"${n}.${action}": m.audit_action_${s}_${action},`),
	);
	insert("src/features/audit/labels.ts", "audit-target-labels", [`"${n}": m.audit_target_${s},`]);
	insert("src/features/admin/lib/sections.ts", "admin-sections", [
		"{",
		`\t...linkOptions({ to: "/admin/${n}" }),`,
		`\tlabel: m.admin_nav_${s},`,
		`\tdescription: m.${s}_admin_description,`,
		"\ticon: FolderIcon,",
		`\tpermission: "${n}:read",`,
		'\tgroup: "content",',
		"},",
	]);
	// The icon goes into the icons' import (unless an earlier feature added it); Biome sorts the names.
	write("src/features/admin/lib/sections.ts", withIcon(read("src/features/admin/lib/sections.ts"), "FolderIcon"));
	addImport("src/features/admin/commands.ts", `import { ${c}Commands } from "@/features/${n}/commands";`);
	insert("src/features/admin/commands.ts", "commands", [`...${c}Commands,`]);
	insert("tests/server/functions-guards.test.ts", "guarded-functions", [
		`"${n}.ts": [`,
		`\t["list${P}", "${n}:read"],`,
		`\t["get${P}", "${n}:read"],`,
		...(flags.public ? [`\t["is${P}SlugFree", "${n}:read"],`] : []),
		`\t["create${P}", "${n}:create"],`,
		`\t["update${P}", "${n}:update"],`,
		`\t["delete${P}", "${n}:delete"],`,
		"],",
	]);
	insert("e2e/support/pages.ts", "reviewed-pages", [
		`{ route: "/admin/${n}", as: "admin" },`,
		`{ route: "/admin/${n}/new", as: "admin" },`,
		...(flags.public ? [`{ route: "/${n}" },`] : []),
	]);
	insert("e2e/support/pages.ts", "not-reviewed", [
		`"/admin/${n}/$id": "generated by new:feature: no seeded row to open yet (seed one, then review it)",`,
		...(flags.public
			? [`"/${n}/$slug": "generated by new:feature: nothing is published yet (publish one, then review it)",`]
			: []),
	]);
	if (flags.public) {
		insert("tests/server/functions-guards.test.ts", "unguarded-functions", [
			`"${n}-public.ts": {`,
			'\twhy: "public pages: published rows only, read without signing in",',
			`\tfunctions: ["listPublic${P}", "getPublic${P}"],`,
			"},",
		]);
		addImport("src/server/seo/sitemap.ts", `import * as ${c} from "@/server/${n}/service";`);
		insert("src/server/seo/sitemap.ts", "sitemap", [`${c}.sitemapEntries,`]);
		insert("tests/unit/route-seo.test.ts", "indexable", [
			`{ to: "/${n}", label: "${n} list", context: { match: { search: { q: "", page: 1 } } }, path: "/${n}" },`,
			"{",
			`\tto: "/${n}/$slug",`,
			`\tlabel: "${n} page",`,
			'\tcontext: { params: { slug: "sample" }, loaderData: { title: "Sample", description: "The sample page of the generated feature." } },',
			`\tpath: "/${n}/sample",`,
			"},",
		]);
		insert("tests/unit/route-seo.test.ts", "content-titled", [`"${n} page",`]);
	}

	// 3. Messages
	const { Title, TitleNe } = names;
	addMessages({
		[`admin_nav_${s}`]: [Title, TitleNe],
		[`${s}_title`]: [Title, TitleNe],
		[`${s}_admin_description`]: ["Create, edit and delete items.", "वस्तुहरू बनाउनुहोस्, सम्पादन गर्नुहोस् र मेटाउनुहोस्।"],
		[`${s}_new`]: ["New item", "नयाँ वस्तु"],
		[`${s}_new_title`]: ["New item", "नयाँ वस्तु"],
		[`${s}_edit_title`]: ["Edit item", "वस्तु सम्पादन"],
		[`${s}_empty`]: ["Nothing here yet.", "यहाँ अहिलेसम्म केही छैन।"],
		[`${s}_empty_filtered`]: ["No items match the search.", "खोजसँग मिल्ने वस्तु छैन।"],
		[`${s}_search_placeholder`]: ["Title or summary", "शीर्षक वा सारांश"],
		[`${s}_col_title`]: ["Title", "शीर्षक"],
		[`${s}_col_updated`]: ["Updated", "अद्यावधिक"],
		[`${s}_field_title`]: ["Title", "शीर्षक"],
		[`${s}_field_summary`]: ["Summary", "सारांश"],
		[`${s}_section_content`]: ["Content", "सामग्री"],
		[`${s}_section_content_description`]: flags.public
			? ["What the item says, and the address it lives at.", "वस्तुले के भन्छ, र यो कुन ठेगानामा रहन्छ।"]
			: ["What the item says.", "वस्तुले के भन्छ।"],
		[`perm_resource_${s}`]: [Title, TitleNe],
		[`perm_${s}_read`]: ["View items", "वस्तुहरू हेर्ने"],
		[`perm_${s}_create`]: ["Create items", "वस्तुहरू बनाउने"],
		[`perm_${s}_update`]: ["Edit items", "वस्तुहरू सम्पादन गर्ने"],
		[`perm_${s}_delete`]: ["Delete items", "वस्तुहरू मेटाउने"],
		[`audit_action_${s}_create`]: [`${Title}: item created`, `${TitleNe}: वस्तु बनाइयो`],
		[`audit_action_${s}_update`]: [`${Title}: item edited`, `${TitleNe}: वस्तु सम्पादन गरियो`],
		[`audit_action_${s}_delete`]: [`${Title}: item deleted`, `${TitleNe}: वस्तु मेटाइयो`],
		[`audit_target_${s}`]: [`${Title} item`, `${TitleNe} वस्तु`],
		[`command_${s}_new`]: [`New item in ${Title}`, `${TitleNe} मा नयाँ वस्तु`],
		[`command_${s}_new_keywords`]: ["add create", "थप्नुहोस् बनाउनुहोस्"],
		...(flags.public
			? ({
					[`${s}_field_slug`]: ["Slug", "स्लग"],
					[`${s}_field_slug_description`]: [
						"Used in the page address. Filled in from an English title.",
						"पृष्ठको ठेगानामा प्रयोग हुन्छ। अङ्ग्रेजी शीर्षकबाट आफैँ भरिन्छ।",
					],
					[`${s}_field_published`]: ["Published", "प्रकाशित"],
					[`${s}_field_published_description`]: ["Shown on the public pages.", "सार्वजनिक पृष्ठहरूमा देखिन्छ।"],
					[`${s}_col_status`]: ["Status", "अवस्था"],
					[`${s}_status_published`]: ["Published", "प्रकाशित"],
					[`${s}_status_draft`]: ["Draft", "मस्यौदा"],
					[`${s}_public_title`]: [Title, TitleNe],
					[`${s}_public_description`]: [
						`Everything published in ${Title}, in English and Nepali.`,
						`${TitleNe} मा प्रकाशित सबै कुरा, अङ्ग्रेजी र नेपालीमा।`,
					],
					[`${s}_public_empty`]: ["Nothing has been published yet.", "अहिलेसम्म केही प्रकाशित भएको छैन।"],
					[`${s}_public_no_results`]: ["Nothing matches “{q}”.", "“{q}” सँग केही मिल्दैन।"],
					[`${s}_public_back`]: [`All of ${Title}`, `सबै ${TitleNe}`],
				} satisfies Record<string, [string, string]>)
			: {}),
	});

	// 4. Migration, formatting, route tree
	finish(`core_${s}`);

	const publicPages = flags.public ? `\n  Public pages  /${n}, /${n}/<slug> (published rows; in the sitemap)` : "";
	console.log(`
new:feature: created "${n}" (${created.length} files, ${changed.size} shared files updated).

  Admin pages   /admin/${n}, /admin/${n}/new, /admin/${n}/<id>${publicPages}
  Permissions   ${n}:read, :create, :update, :delete (grant them in /admin/roles/permissions)
  Next          pnpm db:migrate, then add your columns (schema, form, columns, messages);
                their migration: pnpm db:generate, then pnpm db:lint --ship
${titleNeOption ? "" : `  Translate     the Nepali name in messages/ne.json (search for "अनुवाद गर्नुहोस्")\n`}`);
}

// ---------------------------------------------------------------------------
// A product's module (--in <product>)
// ---------------------------------------------------------------------------

function makeModule(product: ProductName) {
	if (flags.public || flags.localized) fail("--public and --localized make a core feature; a module takes neither");
	const names = moduleNames(product, feature, titleOption, titleNeOption);
	// Typed as a row: once strip-demo removed every product, PRODUCT_HOSTS is `{}` and its keys `never`.
	const host: ProductModuleHost = PRODUCT_HOSTS[product];
	if (existsSync(path.join(root, "src/features", product, feature)))
		fail(`src/features/${product}/${feature} already exists`);
	if (existsSync(path.join(root, "src/server", product, feature)))
		fail(`src/server/${product}/${feature} already exists`);
	// The product's own schema files: the index holds only `export * from` lines, so it names no table.
	const productSchema = path.join(root, "src/server/db/schema", product);
	const tableFiles = existsSync(productSchema)
		? readdirSync(productSchema)
				.filter((name) => name.endsWith(".ts"))
				.map((name) => `src/server/db/schema/${product}/${name}`)
		: [];
	for (const file of tableFiles) {
		const text = read(file);
		if (new RegExp(`export const ${literal(names.table)}\\b`).test(text) || text.includes(`"${names.tableSql}"`)) {
			fail(`${file} already declares "${names.table}" ("${names.tableSql}")`);
		}
	}

	// 1. Files from the templates
	writeFiles(renderTemplates(moduleTemplates, names, flags));

	// 2. Entries in shared lists: lines outside the product's own region carry its marker (pnpm strip-demo)
	const { Pascal: P, fullSnake: k, Title, TitleNe } = names;
	insert("src/server/db/schema/index.ts", "schema", [`export * from "./${product}/${feature}"; // @${product}`]);
	insert("tests/server/functions-guards.test.ts", `${product}-functions`, [
		`"${product}/${feature}.ts": ["list${P}", "create${P}", "update${P}", "delete${P}"],`,
	]);
	insert("e2e/support/pages.ts", "reviewed-pages", [
		`{ route: "/app/${product}/${feature}", as: "${host.e2eUser}" }, // @${product}`,
	]);
	// The module's other files are inside the product's folders; its test is not.
	insert("scripts/strip-demo.ts", `${product}-paths`, [`"tests/server/${product}-${feature}.test.ts",`]);

	// 3. Messages
	addMessages({
		[`${k}_title`]: [Title, TitleNe],
		[`${k}_description`]: [
			"Your own rows: add, search and delete them.",
			"तपाईंका आफ्नै पङ्क्तिहरू: थप्नुहोस्, खोज्नुहोस् र मेटाउनुहोस्।",
		],
		[`${k}_search`]: ["Search", "खोज्नुहोस्"],
		[`${k}_field_title`]: ["Title", "शीर्षक"],
		[`${k}_add`]: ["Add", "थप्नुहोस्"],
		[`${k}_empty`]: ["Nothing here yet.", "यहाँ अहिलेसम्म केही छैन।"],
		[`${k}_empty_filtered`]: ["No rows match the search.", "खोजसँग मिल्ने पङ्क्ति छैन।"],
		[`${k}_delete`]: ["Delete “{title}”", "“{title}” मेटाउनुहोस्"],
	});

	// 4. Migration, formatting, route tree
	finish(k);

	console.log(`
new:feature: created "${feature}" in ${product} (${created.length} files, ${changed.size} shared files updated).

  Page          /app/${product}/${feature} (signed-in users, guests included; each sees their own rows)
  Access        tests/server/${product}-${feature}.test.ts is the module's access matrix
  Next          pnpm db:migrate, then add your columns (schema, form, messages; their
                migration: pnpm db:generate, then pnpm db:lint --ship); a link in the
                product's navigation; a guest's rows to move on sign-up, if they should (docs/guides/${product}.md)
${titleNeOption ? "" : `  Translate     the Nepali name in messages/ne.json (search for "अनुवाद गर्नुहोस्")\n`}`);
}

if (productOption) {
	const products: ReadonlyArray<string> = productNames();
	if (!products.includes(productOption)) {
		fail(
			`--in takes a product of this checkout: ${products.join(", ") || "none (strip-demo removed them all)"}, not "${productOption}"`,
		);
	}
	makeModule(productOption as ProductName);
} else {
	makeFeature();
}
