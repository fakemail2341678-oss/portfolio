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
 * An entry the generator adds to a shared file: `lines` above its `// @new-feature:<slot>` line, at
 * that line's indent, or an `import` line at its top (Biome sorts it into place).
 */
export type SharedEdit =
	| { file: string; slot: string; lines: ReadonlyArray<string> }
	| { file: string; import: string };

/** A message the generator adds to both message files: its key, English and Nepali. */
export type FeatureMessages = Record<string, [en: string, ne: string]>;

/**
 * The entries a core feature adds to the shared lists, in the order scripts/new-feature.ts writes
 * them. The course's exercise (scripts/learn/exercise.ts) shows and checks the same lines.
 */
export function featureSharedEdits(names: FeatureNames, flags: FeatureFlags): SharedEdit[] {
	const { name: n, snake: s, camel: c, Pascal: P } = names;
	const actions = FEATURE_PERMISSIONS.map(([action]) => action);
	const writes = ["create", "update", "delete"];
	return [
		{ file: "src/server/db/schema/index.ts", slot: "schema", lines: [`export * from "./${n}";`] },
		{
			file: "src/features/rbac/lib/permissions.ts",
			slot: "permissions",
			lines: [`"${n}": ${JSON.stringify(actions).replaceAll(",", ", ")},`],
		},
		{ file: "src/features/rbac/labels.ts", slot: "resource-labels", lines: [`"${n}": m.perm_resource_${s},`] },
		{
			file: "src/features/rbac/labels.ts",
			slot: "permission-labels",
			lines: actions.map((action) => `"${n}:${action}": m.${permissionMessage(s, action)},`),
		},
		{ file: "src/features/audit/schema.ts", slot: "audit-actions", lines: writes.map((a) => `"${n}.${a}",`) },
		{ file: "src/features/audit/schema.ts", slot: "audit-targets", lines: [`"${n}",`] },
		{
			file: "src/features/audit/labels.ts",
			slot: "audit-action-labels",
			lines: writes.map((action) => `"${n}.${action}": m.audit_action_${s}_${action},`),
		},
		{ file: "src/features/audit/labels.ts", slot: "audit-target-labels", lines: [`"${n}": m.audit_target_${s},`] },
		{
			file: "src/features/admin/lib/feature-sections.ts",
			slot: "admin-sections",
			lines: [
				"{",
				`\t...linkOptions({ to: "/admin/${n}" }),`,
				`\tlabel: m.admin_nav_${s},`,
				`\tdescription: m.${s}_admin_description,`,
				"\ticon: FolderIcon,",
				`\tpermission: "${n}:read",`,
				'\tgroup: "content",',
				"},",
			],
		},
		{ file: "src/features/admin/commands.ts", import: `import { ${c}Commands } from "@/features/${n}/commands";` },
		{ file: "src/features/admin/commands.ts", slot: "commands", lines: [`...${c}Commands,`] },
		{
			file: "tests/server/functions-guards.test.ts",
			slot: "guarded-functions",
			lines: [
				`"${n}.ts": [`,
				`\t["list${P}", "${n}:read"],`,
				`\t["get${P}", "${n}:read"],`,
				...(flags.public ? [`\t["is${P}SlugFree", "${n}:read"],`] : []),
				`\t["create${P}", "${n}:create"],`,
				`\t["update${P}", ["${n}:update", "${n}:update-own"]],`,
				`\t["delete${P}", ["${n}:delete", "${n}:delete-own"]],`,
				"],",
			],
		},
		{
			file: "e2e/support/pages.ts",
			slot: "reviewed-pages",
			lines: [
				`{ route: "/admin/${n}", as: "admin" },`,
				`{ route: "/admin/${n}/new", as: "admin" },`,
				...(flags.public ? [`{ route: "/${n}" },`] : []),
			],
		},
		{
			file: "e2e/support/pages.ts",
			slot: "not-reviewed",
			lines: [
				`"/admin/${n}/$id": "generated by new:feature: no seeded row to open yet (seed one, then review it)",`,
				...(flags.public
					? [`"/${n}/$slug": "generated by new:feature: nothing is published yet (publish one, then review it)",`]
					: []),
			],
		},
		...(flags.public ? publicSharedEdits(names) : []),
	];
}

/** A `--public` feature's entries: its unguarded public functions, the sitemap, the SEO test's pages. */
function publicSharedEdits({ name: n, camel: c, Pascal: P }: FeatureNames): SharedEdit[] {
	return [
		{
			file: "tests/server/functions-guards.test.ts",
			slot: "unguarded-functions",
			lines: [
				`"${n}-public.ts": {`,
				'\twhy: "public pages: published rows only, read without signing in",',
				`\tfunctions: ["listPublic${P}", "getPublic${P}"],`,
				"},",
			],
		},
		{ file: "src/server/seo/sitemap.ts", import: `import * as ${c} from "@/server/${n}/service";` },
		{ file: "src/server/seo/sitemap.ts", slot: "sitemap", lines: [`${c}.sitemapEntries,`] },
		{
			file: "tests/utils/indexable-pages.ts",
			slot: "indexable",
			lines: [
				`{ to: "/${n}", label: "${n} list", context: { match: { search: { q: "", page: 1 } } }, path: "/${n}" },`,
				"{",
				`\tto: "/${n}/$slug",`,
				`\tlabel: "${n} page",`,
				'\tcontext: { params: { slug: "sample" }, loaderData: { title: "Sample", description: "The sample page of the generated feature." } },',
				`\tpath: "/${n}/sample",`,
				'\tsitemap: "rows",',
				"},",
			],
		},
		{ file: "tests/unit/route-seo.test.ts", slot: "content-titled", lines: [`"${n} page",`] },
	];
}

/** The messages a core feature adds, in both languages. */
export function featureMessages(names: FeatureNames, flags: FeatureFlags): FeatureMessages {
	const { snake: s, Title, TitleNe } = names;
	return {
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
		...Object.fromEntries(FEATURE_PERMISSIONS.map(([action, en, ne]) => [permissionMessage(s, action), [en, ne]])),
		[`audit_action_${s}_create`]: [`${Title}: item created`, `${TitleNe}: वस्तु बनाइयो`],
		[`audit_action_${s}_update`]: [`${Title}: item edited`, `${TitleNe}: वस्तु सम्पादन गरियो`],
		[`audit_action_${s}_delete`]: [`${Title}: item deleted`, `${TitleNe}: वस्तु मेटाइयो`],
		[`audit_target_${s}`]: [`${Title} item`, `${TitleNe} वस्तु`],
		[`command_${s}_new`]: [`New item in ${Title}`, `${TitleNe} मा नयाँ वस्तु`],
		[`command_${s}_new_keywords`]: ["add create", "थप्नुहोस् बनाउनुहोस्"],
		...(flags.public ? publicMessages(names) : {}),
	};
}

/** A `--public` feature's messages: the slug and published fields, the status, the public pages. */
function publicMessages({ snake: s, Title, TitleNe }: FeatureNames): FeatureMessages {
	return {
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
	};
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
