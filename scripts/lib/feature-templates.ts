/**
 * The templates of `pnpm new:feature` rendered: a core feature's (scripts/templates/feature) and
 * a product's module's (scripts/templates/module, `--in <product>`): the names their files use,
 * and each template's target path and content. scripts/new-feature.ts writes them;
 * tests/unit/standard/generator.test.ts checks that what they make follows the standard.
 *
 * Paths and contents use the tokens `__name__`, `__snake__`, `__camel__`, `__Pascal__`,
 * `__UPPER__`, `__Title__` and `__TitleNe__` (a module's add those of `moduleNames`);
 * `{{#flag}}…{{/flag}}` and `{{^flag}}…{{/flag}}` keep text with or without a flag;
 * `*.public.tpl` files exist only with --public.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

/** The generator's switches: public pages, localized content. */
export type FeatureFlags = { public: boolean; localized: boolean };

/**
 * A generated feature's permissions, in catalog order, with their labels (English, Nepali).
 * update-own and delete-own are the own-records scope (decision 0444).
 */
export const FEATURE_PERMISSIONS: ReadonlyArray<[action: string, en: string, ne: string]> = [
	["read", "View items", "वस्तुहरू हेर्ने"],
	["create", "Create items", "वस्तुहरू बनाउने"],
	["update", "Edit items", "वस्तुहरू सम्पादन गर्ने"],
	["update-own", "Edit own items", "आफ्ना वस्तुहरू सम्पादन गर्ने"],
	["delete", "Delete items", "वस्तुहरू मेटाउने"],
	["delete-own", "Delete own items", "आफ्ना वस्तुहरू मेटाउने"],
];

/** A permission's message key: `perm_<feature>_<action>`, `update-own` as `update_own`. */
export const permissionMessage = (snake: string, action: string) => `perm_${snake}_${action.replace("-", "_")}`;
/** A feature's name in every spelling the templates need. */
export type FeatureNames = {
	name: string;
	snake: string;
	camel: string;
	Pascal: string;
	UPPER: string;
	Title: string;
	TitleNe: string;
};

const capital = (word: string) => (word[0]?.toUpperCase() ?? "") + word.slice(1);

/** Every spelling of a kebab-case feature name. Without a Nepali title the English one is marked for translation. */
export function featureNames(feature: string, title?: string, titleNe?: string): FeatureNames {
	const words = feature.split("-");
	const Title = title ?? capital(words.join(" "));
	return {
		name: feature,
		snake: words.join("_"),
		camel: (words[0] ?? "") + words.slice(1).map(capital).join(""),
		Pascal: words.map(capital).join(""),
		UPPER: words.join("_").toUpperCase(),
		Title,
		// Nepali messages must differ from the English ones.
		TitleNe: titleNe ?? `${Title} (अनुवाद गर्नुहोस्)`,
	};
}

/** Keeps `{{#flag}}…{{/flag}}` when the flag is set and `{{^flag}}…{{/flag}}` when it isn't; a tag alone on a line takes the line with it. */
const sections = (text: string, flags: FeatureFlags) => {
	let out = text.replace(/^[ \t]*(\{\{[#^/]\w+\}\})[ \t]*\r?\n/gm, "$1");
	for (;;) {
		const next = out.replace(
			/\{\{([#^])(\w+)\}\}((?:(?!\{\{[#^]\2\}\})[\s\S])*?)\{\{\/\2\}\}/g,
			(_, kind: string, flag: string, inner: string) =>
				(kind === "#") === Boolean(flags[flag as keyof FeatureFlags]) ? inner : "",
		);
		if (next === out) return out;
		out = next;
	}
};

/** Each `__token__` replaced by its value, the longest token first (`__TitleNe__` before `__Title__`). */
const fill = (text: string, tokens: Readonly<Record<string, string>>) =>
	Object.keys(tokens)
		.sort((a, b) => b.length - a.length)
		.reduce((out, token) => out.replaceAll(`__${token}__`, tokens[token] ?? ""), text);

/** The products a module can be made in (`--in <product>`), and what each does its own way. */
export type ProductModuleHost = {
	/** The table prefix (`tl_`, …) without its underscore. */
	prefix: string;
	/** The product's services type and the module it comes from. */
	services: string;
	servicesFrom: string;
	/** Where the caller is in those services, and their user id there (`user.id`, `viewer.userId`). */
	ownerKey: string;
	ownerField: string;
	/** The folder under src/routes/ whose pages have the product's shell. */
	routeDir: string;
	/** Who the browser review signs in as (e2e/support/users.ts). */
	e2eUser: string;
};

/**
 * The four products' differences, as data: one set of templates
 * (scripts/templates/module) serves them all. Every product has `require<Product>User`,
 * `with<Product>Services`, `<product>Head` and `<product>Links.signIn`, so those are tokens.
 */
export const PRODUCT_HOSTS = {
	// taskline:start
	taskline: {
		prefix: "tl",
		services: "TasklineServices",
		servicesFrom: "@/server/taskline/access",
		ownerKey: "user",
		ownerField: "id",
		routeDir: "_taskline/app/taskline/_shell",
		e2eUser: "admin",
	},
	// taskline:end
	// marquee:start
	marquee: {
		prefix: "pd",
		services: "MarqueeServices",
		servicesFrom: "@/server/marquee/library/service",
		ownerKey: "viewer",
		ownerField: "userId",
		routeDir: "_marquee/app/marquee",
		e2eUser: "viewer",
	},
	// marquee:end
	// chaal:start
	chaal: {
		prefix: "ch",
		services: "ChaalServices",
		servicesFrom: "@/server/chaal/context",
		ownerKey: "user",
		ownerField: "id",
		routeDir: "_chaal/app/chaal",
		e2eUser: "viewer",
	},
	// chaal:end
	// kharcha:start
	kharcha: {
		prefix: "kh",
		services: "KharchaServices",
		servicesFrom: "@/server/kharcha/access",
		ownerKey: "user",
		ownerField: "id",
		routeDir: "_kharcha/app/kharcha/_shell",
		e2eUser: "kharcha",
	},
	// kharcha:end
} satisfies Record<string, ProductModuleHost>;

/** A product's name, as `--in` takes it. */
export type ProductName = keyof typeof PRODUCT_HOSTS;

/** The products this checkout still has (`pnpm strip-demo` removes the others' rows above). */
export const productNames = (): ProductName[] => Object.keys(PRODUCT_HOSTS) as ProductName[];

/**
 * Every token of a module's templates: the module's own spellings (`__name__` is the folder,
 * `__camel__` and `__Pascal__` carry the product, `taskline` + `saved-views` makes
 * `tasklineSavedViews`), its table, its message prefix, and the product's row of PRODUCT_HOSTS.
 */
export function moduleNames(product: ProductName, module: string, title?: string, titleNe?: string) {
	const host: ProductModuleHost = PRODUCT_HOSTS[product];
	const own = featureNames(module, title, titleNe);
	const full = featureNames(`${product}-${module}`);
	return {
		...own,
		camel: full.camel,
		Pascal: full.Pascal,
		UPPER: full.UPPER,
		full: full.name,
		fullSnake: full.snake,
		product,
		Product: capital(product),
		table: host.prefix + own.Pascal,
		tableSql: `${host.prefix}_${own.snake}`,
		Services: host.services,
		servicesFrom: host.servicesFrom,
		ownerKey: host.ownerKey,
		ownerField: host.ownerField,
		routeDir: host.routeDir,
	};
}

const walk = (dir: string): string[] =>
	readdirSync(dir).flatMap((entry) => {
		const full = path.join(dir, entry);
		return statSync(full).isDirectory() ? walk(full) : [full];
	});

/** Every file the templates in `dir` make for a feature or a module: its path from the repository's root, and its content. */
export function renderTemplates(
	dir: string,
	names: Readonly<Record<string, string>>,
	flags: FeatureFlags,
): Array<{ target: string; content: string }> {
	return walk(dir)
		.filter((template) => flags.public || !template.endsWith(".public.tpl"))
		.map((template) => ({
			target: fill(path.relative(dir, template).replaceAll("\\", "/"), names).replace(/(\.public)?\.tpl$/, ""),
			content: fill(sections(readFileSync(template, "utf8"), flags), names),
		}));
}

/**
 * `source` with `icon` in its `lucide-react` import (unchanged when it is there), on a line of its
 * own: Biome then sorts it among the names. Put on the `import {` line, Biome glued it to the next
 * name's trailing `// @layer` comment, where it was commented out.
 */
export function withIcon(source: string, icon: string): string {
	const iconImport = /import \{([^}]*)\} from "lucide-react";/;
	const names = iconImport.exec(source)?.[1];
	if (names === undefined) throw new Error(`no lucide-react import to add ${icon} to`);
	const imported = names
		.replace(/\/\/.*$/gm, "")
		.split(",")
		.map((name) => name.replace(/^\s*type\s+/, "").trim());
	if (imported.includes(icon)) return source;
	return source.replace(iconImport, (_, list: string) => `import {\n\t${icon},${list}} from "lucide-react";`);
}
