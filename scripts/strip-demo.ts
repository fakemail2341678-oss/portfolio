/**
 * pnpm strip-demo [--keep-portfolio] [--keep-apps] [--keep-taskline] [--keep-marquee] [--keep-chaal] [--keep-kharcha] [--no-build]
 *
 * Turns the template into a clean starting point (docs/guides/new-project.md) by
 * removing layers, each whole: its files, its marked code in shared files, its
 * package scripts, crons, knip entries and tables, and every message nothing uses
 * any more. Run it on a fresh clone. The core always stays: auth, admin, RBAC, audit,
 * attachments, i18n, SEO, Test CRUD and all of /dev (the dev-only references, 0163).
 *
 * - `portfolio`: the portfolio at `/` (src/routes/_site, features/portfolio). A neutral
 *   landing page takes its place (scripts/templates/landing).
 * - `apps`: the showcase apps under /apps (filled by Task 41).
 * - `taskline`: Taskline, the project management app at /app/taskline (Part 5, from Task 46).
 * - `marquee`: Marquee, the movie and series product at /app/marquee (Part 6, from Task 59).
 * - `chaal`: Chaal, the chess app on Lichess at /app/chaal (Part 7, from Task 71).
 * - `kharcha`: Kharcha, the expense tracker and bill splitter at /app/kharcha (Part 8, from Task 86).
 *
 * Markers: scripts/lib/strip-markers.ts. Paths per layer are data in
 * scripts/lib/strip-layers.ts, so a task that adds to a layer appends to its lists. Then it removes dependencies
 * nothing imports (knip), formats what it touched, compiles the messages, turns
 * dropped tables into a migration and builds (skip with --no-build). Once no
 * layer is left, it deletes itself.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { allowFindings, MIGRATIONS_DIR, migrationFiles, recordShipped, SHIPPED_FILE } from "./lib/migrations.ts";
import { SPECS } from "./lib/strip-layers.ts";
import { LAYERS, RECORDS, SHARED, stripLayer, TEXT, TOOL } from "./lib/strip-markers.ts";
import { FILE_SIZE_LIMIT } from "./standard/sizes.ts";

/** Written when the portfolio goes: the home page becomes a neutral landing page. */
const LANDING = {
	template: "scripts/templates/landing/index.tsx.tpl",
	target: "src/routes/_public/index.tsx",
	messages: {
		landing_title: ["Welcome", "स्वागत छ"],
		landing_intro: [
			"A fast, server-rendered app, fully available in English and Nepali.",
			"अङ्ग्रेजी र नेपाली दुवैमा पूर्ण रूपमा उपलब्ध, छिटो र सर्भरमा रेन्डर हुने एप।",
		],
		landing_description: [
			"A fast, server-rendered app in English and Nepali.",
			"अङ्ग्रेजी र नेपालीमा छिटो, सर्भरमा रेन्डर हुने एप।",
		],
		landing_cta: ["Open your account", "आफ्नो खाता खोल्नुहोस्"],
	},
	/** Neutral copy for messages the core keeps (en, ne). */
	neutral: {
		site_description: [
			"A fast, server-rendered app in English and Nepali.",
			"अङ्ग्रेजी र नेपालीमा छिटो, सर्भरमा रेन्डर हुने एप।",
		],
		home_intro: [
			"A fast, server-rendered app, fully available in English and Nepali.",
			"अङ्ग्रेजी र नेपाली दुवैमा पूर्ण रूपमा उपलब्ध, छिटो र सर्भरमा रेन्डर हुने एप।",
		],
	},
	/** Lines added at `// @strip-demo:<slot>` markers (the marker line is replaced). */
	inserts: [
		{
			file: "tests/utils/indexable-pages.ts",
			slot: "indexable",
			text: '\t{ to: "/", label: "home", context: {}, path: "/" },',
		},
	],
} as const;

/** Removed with the script once no layer is left. */
const SELF = [
	"scripts/strip-demo.ts",
	"scripts/lib/strip-markers.ts",
	"scripts/lib/strip-layers.ts",
	"scripts/template-rows.ts",
	"scripts/templates/landing",
	"tests/unit/strip-markers.test.ts",
];

const root = path.resolve(import.meta.dirname, "..");
const at = (file: string) => path.join(root, file);
const args = process.argv.slice(2);
const build = !args.includes("--no-build");
const kept = new Set(LAYERS.filter((layer) => args.includes(`--keep-${layer}`)));
const unknown = args.filter((arg) => !["--no-build", ...LAYERS.map((layer) => `--keep-${layer}`)].includes(arg));

const fail = (message: string): never => {
	console.error(`strip-demo: ${message}`);
	process.exit(1);
};
if (unknown.length > 0) {
	fail(`unknown option ${unknown.join(" ")} (use ${LAYERS.map((layer) => `--keep-${layer}`).join(", ")}, --no-build)`);
}

const stripped = LAYERS.filter((layer) => !kept.has(layer));
/** Nothing kept: the script goes too, with what exists only for it (its `strip-demo` markers). */
const allGone = kept.size === 0;
const markerSets: string[] = allGone ? [...stripped, TOOL] : [...stripped];
const present = stripped.filter((layer) => existsSync(at(SPECS[layer].sentinel)));
const changed = new Set<string>();
const readJson = <T>(file: string): T => JSON.parse(readFileSync(at(file), "utf8")) as T;
const writeJson = (file: string, data: unknown) => {
	writeFileSync(at(file), `${JSON.stringify(data, null, "\t")}\n`);
	changed.add(file);
};

// 1. The layers' own files and folders
for (const layer of stripped) {
	for (const file of SPECS[layer].paths) rmSync(at(file), { recursive: true, force: true });
	for (const file of SPECS[layer].schema) rmSync(at(file), { force: true });
}
for (const shared of SHARED) {
	if (shared.layers.every((layer) => stripped.includes(layer))) {
		for (const file of shared.paths) rmSync(at(file), { recursive: true, force: true });
	}
}

// 2. Their marked code in every tracked text file
const tracked = spawnSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8" });
if (tracked.status !== 0) fail("git ls-files failed (run it in a git checkout)");
let markedFiles = 0;
for (const file of tracked.stdout.split("\0")) {
	if (!file || !TEXT.test(file) || RECORDS.test(file) || !existsSync(at(file)) || statSync(at(file)).isDirectory()) {
		continue;
	}
	let content = readFileSync(at(file), "utf8");
	let touched = false;
	for (const layer of markerSets) {
		const next = stripLayer(content, layer);
		if (next === null) continue;
		content = next;
		touched = true;
	}
	if (!touched) continue;
	writeFileSync(at(file), content);
	changed.add(file);
	markedFiles += 1;
}

if (present.length === 0 && markedFiles === 0) {
	console.log(`strip-demo: nothing to strip (${stripped.join(", ") || "every layer kept"}).`);
	process.exit(0);
}

// 2b. The file-size list (scripts/standard/sizes.ts, decision 0439): a listed file the strip shortened
// takes its new length, and leaves the list once within the limit, as the rule asks of a file without
// layer lines. A product's own entries already went with their markers.
const SIZES = "scripts/standard/sizes.ts";
if (existsSync(at(SIZES))) {
	const lines = (text: string) => text.split("\n").length - (text.endsWith("\n") ? 1 : 0);
	const sizes = readFileSync(at(SIZES), "utf8");
	const next = sizes.replace(/^\t"([^"]+)": (\d+),(.*)\n/gm, (entry, file: string, listed: string, rest: string) => {
		if (!existsSync(at(file))) return "";
		const length = lines(readFileSync(at(file), "utf8"));
		if (length <= FILE_SIZE_LIMIT) return "";
		return length < Number(listed) ? `\t"${file}": ${length},${rest}\n` : entry;
	});
	if (next !== sizes) {
		writeFileSync(at(SIZES), next);
		changed.add(SIZES);
	}
}

// 3. Config that can't hold markers: package scripts, crons, knip entries
const pkg = readJson<{ scripts: Record<string, string> }>("package.json");
const vercel = readJson<{ crons?: Array<{ path: string }> }>("vercel.json");
const knip = readJson<{ entry: string[] }>("knip.json");
for (const layer of stripped) {
	for (const script of SPECS[layer].packageScripts) delete pkg.scripts[script];
	vercel.crons = vercel.crons?.filter((cron) => !SPECS[layer].crons.includes(cron.path));
	knip.entry = knip.entry.filter((entry) => !SPECS[layer].knipEntries.includes(entry));
}
for (const shared of SHARED) {
	if (!shared.layers.every((layer) => stripped.includes(layer))) continue;
	for (const script of shared.packageScripts ?? []) delete pkg.scripts[script];
}
if (allGone) delete pkg.scripts["strip-demo"];
writeJson("package.json", pkg);
writeJson("vercel.json", vercel);
writeJson("knip.json", knip);

// 4. The portfolio's place: a neutral landing page, its messages and its test entries
const messages = {
	en: readJson<Record<string, string>>("messages/en.json"),
	ne: readJson<Record<string, string>>("messages/ne.json"),
};
if (present.includes("portfolio")) {
	mkdirSync(path.dirname(at(LANDING.target)), { recursive: true });
	writeFileSync(at(LANDING.target), readFileSync(at(LANDING.template), "utf8"));
	changed.add(LANDING.target);
	for (const [key, [en, ne]] of Object.entries({ ...LANDING.messages, ...LANDING.neutral })) {
		messages.en[key] = en;
		messages.ne[key] = ne;
	}
	for (const insert of LANDING.inserts) {
		const content = readFileSync(at(insert.file), "utf8");
		const marker = new RegExp(`^.*// @strip-demo:${insert.slot}\\b.*$`, "m");
		if (!marker.test(content)) fail(`${insert.file}: no // @strip-demo:${insert.slot} marker`);
		writeFileSync(
			at(insert.file),
			content.replace(marker, () => insert.text),
		);
		changed.add(insert.file);
	}
}

// 5. The script itself, once nothing is left to strip
if (allGone) for (const file of SELF) rmSync(at(file), { recursive: true, force: true });

// 6. Messages nothing uses any more (the rule of tests/unit/i18n-message-usage.test.ts)
const sourceText = () => {
	let text = "";
	const walk = (dir: string) => {
		for (const entry of readdirSync(dir, { withFileTypes: true })) {
			const full = path.join(dir, entry.name);
			if (entry.isDirectory()) {
				if (entry.name !== "paraglide") walk(full);
			} else if (/\.(ts|tsx)$/.test(entry.name)) text += readFileSync(full, "utf8");
		}
	};
	walk(at("src"));
	walk(at(".storybook"));
	return text;
};
const code = sourceText();
let removedMessages = 0;
for (const [locale, values] of Object.entries(messages)) {
	for (const key of Object.keys(values)) {
		if (key === "$schema" || new RegExp(`\\bm\\.${key}\\b`).test(code)) continue;
		delete values[key];
		if (locale === "en") removedMessages += 1;
	}
	writeJson(`messages/${locale}.json`, values);
}

// 7. Commands: messages, unused dependencies, formatting, migrations, route tree
const node = process.execPath;
/** vite.config.ts and drizzle.config.ts validate env when loaded (by knip, drizzle-kit, the build). */
const configEnv = {
	VITE_APP_TITLE: process.env.VITE_APP_TITLE || "App",
	VITE_SITE_URL: process.env.VITE_SITE_URL || "http://localhost:3000",
	DATABASE_URL: process.env.DATABASE_URL || "postgresql://strip:strip@localhost:5432/strip",
};
const run = (label: string, command: string, commandArgs: string[], env: Record<string, string> = {}) => {
	console.log(`strip-demo: ${label}`);
	const result = spawnSync(command, commandArgs, {
		cwd: root,
		stdio: "inherit",
		// pnpm is a .cmd shim on Windows; node itself must not go through the shell (spaces in its path).
		shell: process.platform === "win32" && command === "pnpm",
		env: { ...process.env, ...env },
	});
	if (result.status !== 0) fail(`${label} failed`);
};

run("compiling messages", node, [
	"node_modules/@inlang/paraglide-js/bin/run.js",
	"compile",
	"--project",
	"./project.inlang",
	"--output-structure",
	"locale-modules",
	"--silent",
]);
run(
	"removing dependencies nothing imports any more",
	node,
	["node_modules/knip/bin/knip.js", "--fix", "--fix-type", "dependencies", "--no-exit-code", "--no-progress"],
	configEnv,
);
// The Learn page's lines for the packages knip just removed (its test refuses a line for a package that is gone).
pruneLearnPackages();
run("updating the lockfile", "pnpm", ["install", "--no-frozen-lockfile"]);
run("formatting", node, [
	"node_modules/@biomejs/biome/bin/biome",
	"check",
	"--write",
	"--no-errors-on-unmatched",
	...[...changed].filter((file) => existsSync(at(file))),
]);
// Always: a layer can also own columns of a kept table (the apps layer, a project's app_slug); drizzle-kit
// writes nothing when the schema didn't change.
if (stripped.length > 0) {
	run(
		"writing the migration that drops the layers' tables and columns",
		node,
		// The standard: a migration's name starts with its layer; what is left after stripping is the core.
		["node_modules/drizzle-kit/bin.cjs", "generate", "--name", `core_strip_${stripped.join("_")}`],
		configEnv,
	);
	// It drops tables and columns, which the lint refuses without a reason, and it is final: allowed
	// and recorded here, so the new project's gates pass as it stands (decision 0315).
	const name = `_core_strip_${stripped.join("_")}.sql`;
	const migrationsDir = at(MIGRATIONS_DIR);
	for (const file of migrationFiles(migrationsDir).filter((each) => each.endsWith(name))) {
		const sql = readFileSync(path.join(migrationsDir, file), "utf8");
		writeFileSync(
			path.join(migrationsDir, file),
			allowFindings(sql, `strip-demo removed ${stripped.join(", ")}; no release of this project has used them`),
		);
	}
	const recorded = recordShipped(migrationsDir, at(SHIPPED_FILE), (file) => file.endsWith(name));
	if (recorded.length > 0) console.log(`strip-demo: recorded ${recorded.join(", ")} in ${SHIPPED_FILE}`);
	run("formatting the migration's metadata", node, [
		"node_modules/@biomejs/biome/bin/biome",
		"format",
		"--write",
		"drizzle/meta",
	]);
}
if (build) {
	run("building (regenerates the route tree)", node, ["node_modules/vite/bin/vite.js", "build"], configEnv);
}

console.log(`
strip-demo: removed ${stripped.join(" and ")} (${changed.size} files edited, ${removedMessages} messages dropped).
  ${allGone ? "The script removed itself." : `Kept: ${[...kept].join(", ")}; run it again without --keep-… to remove those too.`}
  ${build ? "" : "Run pnpm dev or pnpm build once to regenerate src/routeTree.gen.ts.\n  "}Next: docs/guides/new-project.md (rename, env, first admin), then pnpm new:feature <name>.
`);

/** Drops `PACKAGE_USES` lines (scripts/learn/packages.ts) whose package is no longer in package.json. */
function pruneLearnPackages() {
	const file = "scripts/learn/packages.ts";
	const manifest = readJson<{ dependencies?: Record<string, string>; devDependencies?: Record<string, string> }>(
		"package.json",
	);
	const installed = new Set([
		...Object.keys(manifest.dependencies ?? {}),
		...Object.keys(manifest.devDependencies ?? {}),
	]);
	const lines = readFileSync(at(file), "utf8").split("\n");
	const start = lines.findIndex((line) => line.startsWith("export const PACKAGE_USES"));
	if (start < 0) fail(`${file}: no PACKAGE_USES`);
	const remaining: string[] = [];
	let inside = false;
	let dropping = false;
	for (const [index, line] of lines.entries()) {
		if (index === start) inside = true;
		else if (inside && line.startsWith("};")) inside = false;
		const key = inside ? /^\t(?:"([^"]+)"|([\w.-]+)):/.exec(line) : null;
		if (key && !installed.has(key[1] ?? key[2] ?? "")) dropping = true;
		if (!dropping) remaining.push(line);
		// An entry ends at its comma: Biome may have put a long value on the next line.
		else if (line.trimEnd().endsWith(",")) dropping = false;
	}
	if (remaining.length === lines.length) return;
	writeFileSync(at(file), remaining.join("\n"));
	changed.add(file);
}
