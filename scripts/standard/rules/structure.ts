/**
 * The standard's rules for where files live: a feature folder's shape, the server's file pairs,
 * the tests' folders and names, and how long a file may be (docs/guides/conventions.md, "The standard").
 */
import { LAYERS } from "../../lib/strip-markers.ts";
import { FILE_SIZE_LIMIT, OVERSIZED_FILES } from "../sizes.ts";
import {
	base,
	type Deviation,
	dirOf,
	isCode,
	isStory,
	parse,
	type Rule,
	sourceFiles,
	stem,
	type Tree,
} from "../tree.ts";
import { FEATURE_FILES, FEATURE_SUBFOLDERS } from "../vocabulary.ts";

// learn:start feature
const FEATURES = "src/features/";
const SUBFOLDERS: ReadonlySet<string> = new Set(FEATURE_SUBFOLDERS);

/** The part of a feature file's path that is its `components/`, `hooks/` or `lib/` folder, if it is in one. */
function subfolderOf(file: string): string | undefined {
	return file
		.slice(FEATURES.length)
		.split("/")
		.slice(0, -1)
		.find((part) => SUBFOLDERS.has(part));
}

/** Code files that sit directly in a feature folder: beside the data files, in no subfolder. */
const looseFiles = (tree: Tree) =>
	tree.files.filter((file) => file.startsWith(FEATURES) && isCode(file) && subfolderOf(file) === undefined);

const featureFile: Rule = {
	id: "feature-file",
	rule: `A feature folder holds only ${Object.keys(FEATURE_FILES).join(", ")}, and the folders ${FEATURE_SUBFOLDERS.join("/, ")}/.`,
	check: (tree) =>
		looseFiles(tree)
			.filter((file) => file.endsWith(".ts") && !(base(file) in FEATURE_FILES))
			.map((file) => ({
				key: file,
				message: base(file).startsWith("use-")
					? "a hook: move it to the feature's hooks/"
					: "not a file of the standard: move it to the feature's lib/ (no React), or to hooks/ as use-<thing>.ts",
			})),
};

const featureComponent: Rule = {
	id: "feature-component",
	rule: "A feature's components are in its components/ folder; only columns.tsx and filters.tsx sit beside the data files.",
	check: (tree) =>
		looseFiles(tree)
			.filter((file) => file.endsWith(".tsx") && !isStory(file) && !(base(file) in FEATURE_FILES))
			.map((file) => ({ key: file, message: "move it (and its stories) to the feature's components/" })),
};

const featureLib: Rule = {
	id: "feature-lib",
	rule: "A feature's lib/ holds no React, and its hooks/ holds only use-<thing> files.",
	check: (tree) => {
		const found: Deviation[] = [];
		for (const file of tree.files) {
			if (!file.startsWith(FEATURES) || !isCode(file)) continue;
			const folder = subfolderOf(file);
			if (folder === "lib") {
				const react = file.endsWith(".tsx") || /from "react(\/[^"]*)?"/.test(parse(tree, file).text);
				if (react)
					found.push({
						key: file,
						message: "lib/ is for code without React: a hook goes to hooks/, a component to components/",
					});
			} else if (folder === "hooks" && !base(file).startsWith("use-")) {
				found.push({ key: file, message: "hooks/ holds use-<thing>.ts files only" });
			}
		}
		return found;
	},
};
// learn:end feature

const serverFile: Rule = {
	id: "server-file",
	rule: "A server module is a folder with repository.ts and service.ts, never <thing>-repository.ts or <thing>-service.ts.",
	check: (tree) =>
		tree.files
			.filter((file) => file.startsWith("src/server/") && /-(repository|service)\.ts$/.test(file))
			.map((file) => {
				const [, thing, kind] = /([^/]+)-(repository|service)\.ts$/.exec(file) ?? [];
				return { key: file, message: `move it to ${dirOf(file)}/${thing}/${kind}.ts` };
			}),
};

// learn:start tests
// tests/api: the HTTP contract against the built server (G33, decision 0400).
const TEST_FOLDERS = ["tests/unit/", "tests/server/", "tests/components/", "tests/api/"];
const isTest = (file: string) => file.startsWith("tests/") && /\.test\.tsx?$/.test(file);

const testPlace: Rule = {
	id: "test-place",
	rule: "Tests live in tests/unit, tests/server, tests/components or tests/api.",
	check: (tree) =>
		tree.files
			.filter((file) => isTest(file) && !TEST_FOLDERS.some((folder) => file.startsWith(folder)))
			.map((file) => ({
				key: file,
				message:
					"move it to tests/unit (pure logic), tests/server (PGlite), tests/components (jsdom) or tests/api (over HTTP)",
			})),
};

/** Every name a test can be about: a file or a folder of the source, the scripts or the e2e suite. */
function subjects(tree: Tree): Set<string> {
	const names = new Set<string>();
	for (const file of tree.files) {
		if (!/^(src|scripts|e2e)\//.test(file)) continue;
		names.add(stem(file).replace(/\.(stories|server|client|config)$/, ""));
		for (const part of file.split("/").slice(1, -1)) names.add(part.replace(/^_/, ""));
	}
	return names;
}

const testName: Rule = {
	id: "test-name",
	rule: "A test file is <subject>[-<topic>].test.ts, where the subject is a feature, a module or a file of the source.",
	check: (tree) => {
		const known = subjects(tree);
		const found: Deviation[] = [];
		for (const file of tree.files.filter(isTest)) {
			// A folder of tests is named after its subject too (tests/components/forms/, tests/unit/standard/).
			const folders = file.split("/").slice(2, -1);
			if (folders.some((folder) => known.has(folder))) continue;
			const words = stem(file)
				.replace(/\.test$/, "")
				.split("-");
			const named = words.some((_, index) => known.has(words.slice(0, words.length - index).join("-")));
			if (!named) found.push({ key: file, message: "name it after what it tests: <feature>[-<topic>].test.ts" });
		}
		return found;
	},
};
// learn:end tests

// learn:start size
/** A file's length in lines, as `wc -l` counts them for a file that ends in a newline. */
const lengthOf = (text: string) => text.split("\n").length - (text.endsWith("\n") ? 1 : 0);

/** Whether a file holds a layer's lines, which `pnpm strip-demo` removes (so it may get shorter there). */
const hasLayerLines = (text: string) =>
	LAYERS.some((layer) => text.includes(`// @${layer}`) || text.includes(`${layer}:start`));

const SIZES_FILE = "scripts/standard/sizes.ts";

const fileSize: Rule = {
	id: "file-size",
	rule: `A file in src/ or scripts/ has at most ${FILE_SIZE_LIMIT} lines; a file on the list in ${SIZES_FILE} has at most its listed length, and the list only shrinks.`,
	check: (tree) => {
		const found: Deviation[] = [];
		const files = [
			...sourceFiles(tree, { stories: true }),
			...tree.files.filter((file) => file.startsWith("scripts/") && isCode(file)),
		];
		for (const file of files) {
			const text = tree.read(file);
			const length = lengthOf(text);
			const listed = OVERSIZED_FILES[file];
			if (listed === undefined) {
				if (length > FILE_SIZE_LIMIT)
					found.push({
						key: file,
						message: `${length} lines, over ${FILE_SIZE_LIMIT}: split it (a sub-component, a lib/ helper, a module per area)`,
					});
			} else if (length > listed) {
				found.push({ key: file, message: `${length} lines, over its ${listed} in ${SIZES_FILE}: split it` });
			} else if (length < listed && !hasLayerLines(text)) {
				// strip-demo shortens a file with layer lines, so only a file without them is held to its length.
				found.push({
					key: file,
					message:
						length > FILE_SIZE_LIMIT
							? `${length} lines: lower its length in ${SIZES_FILE} to ${length}`
							: `${length} lines, within the limit: remove it from ${SIZES_FILE}`,
				});
			}
		}
		// The list describes this repository: a tree without it (the rules' own fixture) has no stale entries.
		if (tree.files.includes(SIZES_FILE)) {
			for (const file of Object.keys(OVERSIZED_FILES).filter((each) => !tree.files.includes(each)))
				found.push({ key: SIZES_FILE, message: `${file} is gone: remove its entry` });
		}
		return found;
	},
};
// learn:end size

/** The rules about where files go: feature and server folders, tests. */
export const structureRules: Rule[] = [
	featureFile,
	featureComponent,
	featureLib,
	serverFile,
	testPlace,
	testName,
	fileSize,
];
