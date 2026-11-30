import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { featureNames, moduleNames, productNames, renderTemplates } from "../../../scripts/lib/feature-templates";
import { RULES } from "../../../scripts/standard/rules";
import { memoryTree } from "../../../scripts/standard/tree";
import { FORBIDDEN_IMPORTS } from "../../../scripts/standard/vocabulary";

/** `pnpm new:feature` emits the standard exactly (PLAN Task 100): what its templates make has no deviation. */
describe("the generator's templates follow the standard", () => {
	const variants = [
		{ label: "an admin section", flags: { public: false, localized: false } },
		{ label: "--public --localized", flags: { public: true, localized: true } },
	];

	it.each(variants)("$label", ({ flags }) => {
		const files = renderTemplates("scripts/templates/feature", featureNames("event-logs", "Event logs"), flags);
		expect(files.length).toBeGreaterThan(20);
		const tree = memoryTree(Object.fromEntries(files.map((file) => [file.target, file.content])));
		const found = RULES.flatMap((rule) =>
			rule.check(tree).map((deviation) => `${rule.id}: ${deviation.key}: ${deviation.message}`),
		);
		expect(found).toEqual([]);
	});

	// strip-demo:start (the template leaves with the script)
	// The home a stripped project gets (scripts/strip-demo.ts, LANDING; PLAN Task 108c).
	it("strip-demo's landing page", () => {
		const content = readFileSync("scripts/templates/landing/index.tsx.tpl", "utf8");
		const tree = memoryTree({ "src/routes/_public/index.tsx": content });
		const found = RULES.flatMap((rule) =>
			rule.check(tree).map((deviation) => `${rule.id}: ${deviation.key}: ${deviation.message}`),
		);
		expect(found).toEqual([]);
	});
	// strip-demo:end

	it("names its migration after the layer", () => {
		expect(readFileSync("scripts/new-feature.ts", "utf8")).toMatch(/finish\(`core_\$\{s\}`\)/);
	});
});

/** `pnpm new:feature <module> --in <product>` (PLAN Task 108a, decision 0314): one set of templates, every product. */
describe("the module templates follow the standard in every product", () => {
	it.each(productNames())("--in %s", (product) => {
		const names = moduleNames(product, "saved-views", "Saved views");
		const files = renderTemplates("scripts/templates/module", names, { public: false, localized: false });
		expect(files.map((file) => file.target)).toContain(`src/functions/${product}/saved-views.ts`);
		expect(files.map((file) => file.target)).toContain(`tests/server/${product}-saved-views.test.ts`);
		// No token is left over.
		expect(files.filter((file) => /__[A-Za-z]+__/.test(file.target + file.content)).map((file) => file.target)).toEqual(
			[],
		);
		const tree = memoryTree(Object.fromEntries(files.map((file) => [file.target, file.content])));
		const found = RULES.flatMap((rule) =>
			rule.check(tree).map((deviation) => `${rule.id}: ${deviation.key}: ${deviation.message}`),
		);
		expect(found).toEqual([]);
	});

	// kharcha:start
	it("names the table, the functions and the messages after the product", () => {
		const names = moduleNames("kharcha", "saved-views");
		expect([names.tableSql, names.table, names.Pascal, names.fullSnake, names.full]).toEqual([
			"kh_saved_views",
			"khSavedViews",
			"KharchaSavedViews",
			"kharcha_saved_views",
			"kharcha-saved-views",
		]);
	});
	// kharcha:end

	it("has a slot in each product's guard list and in strip-demo's paths of the product", () => {
		const products = productNames();
		// With no product left there is nothing to check, and strip-demo may have removed itself.
		if (products.length === 0) return;
		const guards = readFileSync("tests/server/functions-guards.test.ts", "utf8");
		const strip = readFileSync("scripts/strip-demo.ts", "utf8");
		for (const product of products) {
			expect(guards).toContain(`// @new-feature:${product}-functions`);
			expect(strip).toContain(`// @new-feature:${product}-paths`);
		}
	});

	it("puts every file it makes in the product's folders, but its test (which strip-demo's paths get)", () => {
		for (const product of productNames()) {
			const outside = renderTemplates("scripts/templates/module", moduleNames(product, "saved-views"), {
				public: false,
				localized: false,
			})
				.map((file) => file.target)
				.filter((target) => !target.split("/").some((part) => part === product || part === `_${product}`));
			expect(outside).toEqual([`tests/server/${product}-saved-views.test.ts`]);
		}
	});
});

type Override = {
	includes?: string[];
	linter?: { rules?: { style?: { noRestrictedImports?: { options?: { patterns?: Array<{ group: string[] }> } } } } };
};

/** Biome shows a forbidden import on its line in the editor; the standard's test is the authority. They must agree. */
describe("biome.json's import boundaries", () => {
	const overrides = (JSON.parse(readFileSync("biome.json", "utf8")) as { overrides: Override[] }).overrides;
	const folderOf = (include: string) => (include.includes("/components/") ? "components" : include.split("/")[1]);

	it("forbid only what the standard forbids", () => {
		const extra: string[] = [];
		for (const override of overrides) {
			const patterns = override.linter?.rules?.style?.noRestrictedImports?.options?.patterns ?? [];
			for (const include of (override.includes ?? []).filter((item) => !item.startsWith("!"))) {
				const folder = folderOf(include) ?? "";
				for (const group of patterns.flatMap((pattern) => pattern.group)) {
					// src/lib/start needs the Start runtime (0158): a rule of its own, for code that runs in Storybook.
					if (group === "@/lib/start/**") continue;
					const target = group.split("/")[1] ?? "";
					if (!FORBIDDEN_IMPORTS[folder]?.includes(target)) extra.push(`${include} forbids ${group}`);
				}
			}
		}
		expect(extra).toEqual([]);
	});

	it("load plugins that exist", () => {
		const config = JSON.parse(readFileSync("biome.json", "utf8")) as {
			plugins?: string[];
			overrides: Array<{ plugins?: string[] }>;
		};
		const plugins = [...(config.plugins ?? []), ...config.overrides.flatMap((override) => override.plugins ?? [])];
		expect(plugins.length).toBeGreaterThan(0);
		for (const plugin of plugins) expect(readFileSync(plugin, "utf8")).toContain("register_diagnostic");
	});
});
