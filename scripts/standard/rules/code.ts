/**
 * The standard's "one way for each thing" rules: writes, reads, thin routes, key handlers, timers,
 * refusals, import boundaries (shared code, products) and documented exports (docs/guides/conventions.md, "The standard").
 *
 * Each deviation names its file and line; any one fails (decision 0363).
 */
import ts from "typescript";
import { inReference } from "../../learn/areas.ts";
import {
	calleeName,
	commentAbove,
	type Deviation,
	dirOf,
	exportsOf,
	hasReason,
	importsOf,
	lineOf,
	parse,
	type Rule,
	reasonOf,
	sourceFiles,
	type Tree,
	visit,
} from "../tree.ts";
import { FORBIDDEN_IMPORTS, PRODUCTS, REASON_WORDS, WIDTH_REASONS, WRITE_CLASSES } from "../vocabulary.ts";

/** Every call in the files, with its file's syntax tree. */
function calls(
	tree: Tree,
	files: string[],
	each: (call: ts.CallExpression, source: ts.SourceFile, file: string) => void,
) {
	for (const file of files) {
		const source = parse(tree, file);
		visit(source, (node) => {
			if (ts.isCallExpression(node)) each(node, source, file);
		});
	}
}

const isNamed = (call: ts.CallExpression, name: string) =>
	ts.isIdentifier(call.expression) && call.expression.text === name;

/** Every raw useMutation outside src/components/crud (where the hook itself is built), with the class it names. */
function rawWrites(
	tree: Tree,
	each: (call: ts.CallExpression, source: ts.SourceFile, file: string, kind?: string) => void,
) {
	const files = sourceFiles(tree).filter((file) => !file.startsWith("src/components/crud/"));
	calls(tree, files, (call, source, file) => {
		if (isNamed(call, "useMutation")) each(call, source, file, reasonOf(source, call, REASON_WORDS.write));
	});
}

const isWriteClass = (kind: string | undefined): kind is keyof typeof WRITE_CLASSES =>
	kind !== undefined && Object.hasOwn(WRITE_CLASSES, kind);

const writePath: Rule = {
	id: "write-path",
	rule: "A write goes through the write hook (useCrudMutation; a form through useCrudForm), never a raw useMutation.",
	check: (tree) => {
		const found: Deviation[] = [];
		rawWrites(tree, (call, source, file, kind) => {
			found.push({
				key: file,
				line: lineOf(source, call),
				// The class says how the layer converts it (`pnpm standard --list write-path`).
				message: `useMutation (${isWriteClass(kind) ? kind : "no class"}): write through useCrudMutation or useCrudForm`,
			});
		});
		return found;
	},
};

const writeClass: Rule = {
	id: "write-class",
	rule: `A raw useMutation (a write-path deviation) says its class (state.md, "Which writes are optimistic") in a "// ${REASON_WORDS.write}: <class>" comment: ${Object.keys(WRITE_CLASSES).join(", ")}.`,
	check: (tree) => {
		const found: Deviation[] = [];
		rawWrites(tree, (call, source, file, kind) => {
			if (isWriteClass(kind)) return;
			found.push({
				key: file,
				line: lineOf(source, call),
				message: `useMutation: say its class above it, "// ${REASON_WORDS.write}: <${Object.keys(WRITE_CLASSES).join(" | ")}> <why>" (state.md, "Which writes are optimistic")`,
			});
		});
		return found;
	},
};

// learn:start read
/**
 * Whether a useQuery's options say `enabled` with something other than `true`: the word alone
 * anywhere in the call (`select: (d) => d.enabled`, `enabled: true`) gates nothing. Options built
 * by a call (`useQuery(xOptions({ …, enabled }))`) are read as text, as before.
 */
function gatedByEnabled(call: ts.CallExpression, source: ts.SourceFile): boolean {
	const options = call.arguments[0];
	if (!options) return false;
	if (!ts.isObjectLiteralExpression(options)) return /\benabled\b/.test(options.getText(source));
	return options.properties.some((property) => {
		if (ts.isShorthandPropertyAssignment(property)) return property.name.text === "enabled";
		if (!ts.isPropertyAssignment(property) || !ts.isIdentifier(property.name)) return false;
		return property.name.text === "enabled" && property.initializer.kind !== ts.SyntaxKind.TrueKeyword;
	});
}

const readPath: Rule = {
	id: "read-path",
	rule: `Page data is read with useSuspenseQuery after the loader's ensureQuery; useQuery needs enabled (asked for after an interaction) or a "// ${REASON_WORDS.read}: <reason>" comment.`,
	check: (tree) => {
		const found: Deviation[] = [];
		calls(tree, sourceFiles(tree), (call, source, file) => {
			if (!isNamed(call, "useQuery")) return;
			if (gatedByEnabled(call, source) || hasReason(source, call, REASON_WORDS.read)) return;
			found.push({
				key: file,
				line: lineOf(source, call),
				message: `useQuery with no reason: load it in the loader and read it with useSuspenseQuery, or say why in "// ${REASON_WORDS.read}: …"`,
			});
		});
		return found;
	},
};
// learn:end read

const routeFiles = (tree: Tree) => sourceFiles(tree).filter((file) => file.startsWith("src/routes/"));

/**
 * The /dev examples are one file each on purpose: the page names that file as its source, so its
 * component is in it, with the hooks and the queries it reads (the router splits the component out).
 */
const EXAMPLES = /^src\/routes\/dev\//;

const routeImport: Rule = {
	id: "route-import",
	rule: "A route file imports a feature's search.ts statically, never its queries, schema or collection (a loader imports those with await import).",
	check: (tree) =>
		routeFiles(tree)
			.filter((file) => !EXAMPLES.test(file))
			.flatMap((file) =>
				importsOf(tree, file)
					.filter((item) => !item.typeOnly && /^@\/features\/.*\/(queries|schema|collections?)$/.test(item.from))
					.map((item) => ({
						key: file,
						line: item.line,
						message: `${item.from}: import it inside the loader with await import, or import the type only`,
					})),
			),
};

/** Hooks a thin route may call: what it reads from the router. */
const ROUTER_HOOKS = /^use(Search|Params|LoaderData|LoaderDeps|RouteContext|Match|Navigate)$/;

/** The root route renders the document itself: it reads the theme and the section's brand for <html>. */
const ROOT = "src/routes/__root.tsx";

const routeThin: Rule = {
	id: "route-thin",
	rule: "A route file holds its loader, search, head and a component that renders one feature component: it calls no hook but the router's.",
	check: (tree) => {
		const found: Deviation[] = [];
		const files = routeFiles(tree).filter((file) => file !== ROOT && !EXAMPLES.test(file));
		calls(tree, files, (call, source, file) => {
			const name = calleeName(call);
			if (!/^use[A-Z]/.test(name) || ROUTER_HOOKS.test(name)) return;
			found.push({
				key: file,
				line: lineOf(source, call),
				message: `${name}: a route's component renders one component from src/features and passes it what came from the URL`,
			});
		});
		return found;
	},
};

const KEY_EVENTS = new Set(["keydown", "keyup", "keypress"]);
const KEY_PROPS = new Set(["onKeyDown", "onKeyUp", "onKeyPress", "onKeyDownCapture", "onKeyUpCapture"]);

const keyHandler: Rule = {
	id: "key-handler",
	rule: `A shortcut is registered with useShortcuts (TanStack Hotkeys); a raw key listener or onKeyDown needs a "// ${REASON_WORDS.keys}: <reason>" comment.`,
	check: (tree) => {
		const found: Deviation[] = [];
		for (const file of sourceFiles(tree)) {
			const source = parse(tree, file);
			visit(source, (node) => {
				const first = ts.isCallExpression(node) ? node.arguments[0] : undefined;
				const listens =
					ts.isCallExpression(node) &&
					calleeName(node) === "addEventListener" &&
					first !== undefined &&
					ts.isStringLiteral(first) &&
					KEY_EVENTS.has(first.text);
				const prop = ts.isJsxAttribute(node) && KEY_PROPS.has(node.name.getText(source));
				if ((listens || prop) && !hasReason(source, node, REASON_WORDS.keys)) {
					found.push({
						key: file,
						line: lineOf(source, node),
						message: `a key handler: register a shortcut with useShortcuts, or say why it is not one in "// ${REASON_WORDS.keys}: …"`,
					});
				}
			});
		}
		return found;
	},
};

// learn:start timer
const TIMERS = new Set(["setTimeout", "setInterval"]);

const timer: Rule = {
	id: "timer",
	rule: `Debouncing, throttling, queuing and batching go through TanStack Pacer; any other setTimeout or setInterval needs a "// ${REASON_WORDS.timer}: <reason>" comment.`,
	check: (tree) => {
		const found: Deviation[] = [];
		calls(tree, sourceFiles(tree), (call, source, file) => {
			const name = calleeName(call);
			if (!TIMERS.has(name) || hasReason(source, call, REASON_WORDS.timer)) return;
			found.push({
				key: file,
				line: lineOf(source, call),
				message: `${name}: use TanStack Pacer, or say why it is not a debounce or a throttle in "// ${REASON_WORDS.timer}: …"`,
			});
		});
		return found;
	},
};
// learn:end timer

/** A column as wide as a page (36rem and up), centred: the layout the width policy replaces. */
const CENTRED_COLUMN = /(?:^|\s)mx-auto(?:\s|$)/;
const PAGE_MAX_WIDTH = /(?:^|\s)(?:[a-z0-9-]+:)*max-w-(?:xl|2xl|3xl|4xl|5xl|6xl|7xl|screen-[a-z0-9]+)(?:\s|$)/;
const NARROW_PAGE = new Set(["wide", "default", "narrow"]);

/** The text of a string or template literal, or undefined for anything else. */
function literalText(node: ts.Node): string | undefined {
	if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
	if (ts.isTemplateExpression(node))
		return [node.head.text, ...node.templateSpans.map((span) => span.literal.text)].join(" ");
	return undefined;
}

const pageWidth: Rule = {
	id: "page-width",
	rule: `App and admin pages fill their content area (Page width="full", laid out by CrudListPage, DetailLayout, SettingsLayout or FormLayout; decision 0309). A narrower Page or a centred page-wide column (mx-auto with max-w-xl and up) needs a "// ${REASON_WORDS.width}: <reason>" comment.`,
	check: (tree) => {
		const found: Deviation[] = [];
		const files = sourceFiles(tree).filter(
			(file) => /^src\/(features|routes)\//.test(file) && file.endsWith(".tsx") && !file.endsWith(".stories.tsx"),
		);
		for (const file of files) {
			const source = parse(tree, file);
			visit(source, (node) => {
				let message: string | undefined;
				if (
					ts.isJsxAttribute(node) &&
					node.name.getText(source) === "width" &&
					node.initializer &&
					ts.isStringLiteral(node.initializer) &&
					NARROW_PAGE.has(node.initializer.text) &&
					ts.isJsxAttributes(node.parent) &&
					node.parent.parent.tagName.getText(source) === "Page"
				) {
					message = `Page width="${node.initializer.text}": app and admin pages are width="full"`;
				} else {
					const text = literalText(node);
					if (text !== undefined && CENTRED_COLUMN.test(text) && PAGE_MAX_WIDTH.test(text)) {
						message =
							"a centred column as wide as a page: fill the content area, and limit only a block of text (max-w-prose)";
					}
				}
				if (message === undefined) return;
				const reason = reasonOf(source, node, REASON_WORDS.width);
				if (reason !== undefined && Object.hasOwn(WIDTH_REASONS, reason)) return;
				found.push({
					key: file,
					line: lineOf(source, node),
					message: `${message}, or say why in "// ${REASON_WORDS.width}: <${Object.keys(WIDTH_REASONS).join("|")}>, …"`,
				});
			});
		}
		return found;
	},
};

const SERVER_SIDE = /^src\/(server|functions|middleware)\//;

const bareError: Rule = {
	id: "bare-error",
	rule: "Server code refuses with an AppError (new AppError, ruleError, notFound), never a bare Error.",
	check: (tree) => {
		const found: Deviation[] = [];
		for (const file of sourceFiles(tree).filter((name) => SERVER_SIDE.test(name))) {
			const source = parse(tree, file);
			visit(source, (node) => {
				// `throw new Error(…)` and `throw Error(…)` make the same bare Error.
				const made = ts.isThrowStatement(node) ? node.expression : undefined;
				if (
					made !== undefined &&
					(ts.isNewExpression(made) || ts.isCallExpression(made)) &&
					ts.isIdentifier(made.expression) &&
					made.expression.text === "Error"
				) {
					found.push({
						key: file,
						line: lineOf(source, node),
						message:
							"throw new Error: a refusal is an AppError (src/lib/errors.ts: AppError, ruleError; src/server/db/crud.ts: notFound)",
					});
				}
			});
		}
		return found;
	},
};

const transaction: Rule = {
	id: "transaction",
	rule: "A transaction is inTransaction (src/server/db/transaction.ts), never db.transaction, so a lost race runs again.",
	check: (tree) => {
		const found: Deviation[] = [];
		const files = sourceFiles(tree).filter((name) => SERVER_SIDE.test(name) && !name.startsWith("src/server/db/"));
		calls(tree, files, (call, source, file) => {
			if (ts.isPropertyAccessExpression(call.expression) && call.expression.name.text === "transaction") {
				found.push({
					key: file,
					line: lineOf(source, call),
					message: "db.transaction: run it through inTransaction(db, work) (src/server/db/transaction.ts)",
				});
			}
		});
		return found;
	},
};

/** Where server routes live: Nitro's (registered in vite.config.ts) and Start's under /api. */
const SERVER_ROUTE = /^src\/(server\/routes\/[^/]+\.ts|routes\/api\/.+\.ts)$/;

const serverRoute: Rule = {
	id: "server-route",
	rule: "A server route is defineApiRoute or defineCron (src/server/http/api-route.ts, cron.ts), never a handler of its own.",
	check: (tree) => {
		const found: Deviation[] = [];
		for (const file of sourceFiles(tree).filter((name) => SERVER_ROUTE.test(name))) {
			const source = parse(tree, file);
			let defined = false;
			visit(source, (node) => {
				if (ts.isCallExpression(node) && ["defineApiRoute", "defineCron"].includes(calleeName(node))) {
					defined = true;
				}
			});
			const own = importsOf(tree, file).find((entry) => entry.from === "nitro" || entry.from === "h3");
			if (!defined || own) {
				found.push({
					key: file,
					line: own?.line ?? 1,
					message: own
						? `imports ${own.from}: a route is defineApiRoute or defineCron`
						: "no defineApiRoute or defineCron: a route says its methods, guards and limits through them",
				});
			}
		}
		return found;
	},
};

/** The path under the root a specifier points to, for `@/x/…` and for relative paths. */
function targetPath(file: string, specifier: string): string | undefined {
	if (specifier.startsWith("@/")) return `src/${specifier.slice(2)}`;
	if (!specifier.startsWith(".")) return undefined;
	const parts = dirOf(file).split("/");
	for (const part of specifier.split("/")) {
		if (part === "..") parts.pop();
		else if (part !== ".") parts.push(part);
	}
	return parts.join("/");
}

/** The folder under src/ a specifier points into, for `@/x/…` and for relative paths. */
function targetRoot(file: string, specifier: string): string | undefined {
	const [root, folder] = targetPath(file, specifier)?.split("/") ?? [];
	return root === "src" ? folder : undefined;
}

const importBoundary: Rule = {
	id: "import-boundary",
	rule: "Shared code knows no feature: src/lib, src/hooks and src/components import no feature, function, route or server code, and the server imports no component or hook.",
	check: (tree) =>
		sourceFiles(tree, { stories: true }).flatMap((file) => {
			const forbidden = FORBIDDEN_IMPORTS[file.split("/")[1] ?? ""];
			if (!forbidden) return [];
			return importsOf(tree, file)
				.filter((item) => !item.typeOnly && forbidden.includes(targetRoot(file, item.from) ?? ""))
				.map((item) => ({
					key: file,
					line: item.line,
					message: `${item.from}: src/${file.split("/")[1]} may not import src/${targetRoot(file, item.from)}`,
				}));
		}),
};

/** The layers a file of src/features, src/server, src/functions or src/routes belongs to, by its folder or file name. */
const PRODUCT_FOLDERS = ["features", "server", "functions", "routes"];
function ownerOf(path: string): string | undefined {
	const [root, folder, name = ""] = path.split("/");
	if (root !== "src" || !PRODUCT_FOLDERS.includes(folder ?? "")) return undefined;
	return name.replace(/^_/, "").split(/[-.]/)[0];
}

const PRODUCT_NAMES: ReadonlyArray<string> = PRODUCTS;
// The apps and the portfolio show the products (a gallery, case studies): a product imports neither.
const OTHER_LAYERS = [...PRODUCTS, "apps", "portfolio"];

const productBoundary: Rule = {
	id: "product-boundary",
	rule: `A product (${PRODUCTS.join(", ")}) imports no other product, nor the apps or the portfolio: its features, server, functions and routes reach only its own code and the shared layers.`,
	check: (tree) =>
		sourceFiles(tree, { stories: true }).flatMap((file) => {
			const owner = ownerOf(file);
			if (!owner || !PRODUCT_NAMES.includes(owner)) return [];
			return importsOf(tree, file).flatMap((item) => {
				const target = targetPath(file, item.from);
				const other = target === undefined ? undefined : ownerOf(target);
				if (!other || other === owner || !OTHER_LAYERS.includes(other)) return [];
				return [
					{
						key: file,
						line: item.line,
						message: `${item.from}: ${owner} may not import ${other}; move what both need to src/lib or src/components`,
					},
				];
			});
		}),
};

const documentedExport: Rule = {
	id: "documented-export",
	rule: "Every export the Learn page lists (the shared folders, tests/utils, scripts) says what it is for in a comment above it.",
	check: (tree) =>
		tree.files.filter(inReference).flatMap((file) => {
			const source = parse(tree, file);
			return exportsOf(tree, file)
				.filter((item) => item.node && commentAbove(source, item.node) === "")
				.map((item) => ({
					key: file,
					line: item.line,
					message: `${item.name}: say what it is for in a comment above it`,
				}));
		}),
};

/** The rules about how code does things: reads, writes, timers, keys, errors, imports, comments. */
export const codeRules: Rule[] = [
	writePath,
	writeClass,
	readPath,
	routeImport,
	routeThin,
	keyHandler,
	timer,
	pageWidth,
	bareError,
	serverRoute,
	transaction,
	importBoundary,
	productBoundary,
	documentedExport,
];
