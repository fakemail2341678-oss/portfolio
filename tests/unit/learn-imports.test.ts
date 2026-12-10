import { describe, expect, it } from "vitest";
import { importsTable, packageImports, packageImportsTable, packageOf, scanImports } from "../../scripts/learn/imports";
import type { Block } from "../../scripts/learn/markdown";
import { embedder } from "../../scripts/learn/path";
import { memoryTree } from "../../scripts/standard/tree";

/**
 * The tables of what the code imports from each package (scripts/learn/imports.ts, decision 0462):
 * every kind of import is counted, text that only looks like one is not, a package `package.json`
 * doesn't list fails the build, and the lesson's directive names a package.
 */
const manifest = JSON.stringify({
	dependencies: { "@tanstack/react-router": "1", react: "19", zod: "4" },
	devDependencies: { "@types/k6": "1", knip: "6" },
});

const tree = (files: Record<string, string>) => memoryTree({ "package.json": manifest, ...files });

const repository = tree({
	"src/a.tsx": [
		'import { Link, type LinkOptions } from "@tanstack/react-router";',
		'import type { ReactNode } from "react";',
		'import * as React from "react";',
		'import { z } from "zod";',
		'import { helper } from "@/lib/helper";',
		'import "./local.css";',
		"export const link = (to: string): ReactNode => React.createElement(Link, { to });",
	].join("\n"),
	"src/b.ts": [
		'import { Link } from "@tanstack/react-router";',
		'export * from "zod/v4";',
		'const later = () => import("@tanstack/react-router/ssr");',
		'const template = `import { notCounted } from "react";`;',
	].join("\n"),
	"scripts/load.ts": 'import http from "k6/http";\nimport { sleep } from "k6";',
	"src/routeTree.gen.ts": 'import { generated } from "@tanstack/react-router";',
});

const cells = (block: Block) =>
	block.kind === "table"
		? block.rows.map((row) => row.map((cell) => cell.map((run) => ("text" in run ? run.text : "")).join("")))
		: [];

describe("the scan", () => {
	it("names a package by its first part, or its scope and name, and none for the repository's own", () => {
		expect(packageOf("@tanstack/react-start/server")).toBe("@tanstack/react-start");
		expect(packageOf("zod/v4")).toBe("zod");
		for (const own of ["./a", "@/lib/a", "virtual:sikai", "node:fs", "#app"]) expect(packageOf(own)).toBeUndefined();
	});

	it("counts named, type, namespace and default imports, re-exports and import(), each file once", () => {
		const router = scanImports(repository).get("@tanstack/react-router") ?? [];
		expect(router.find((entry) => entry.name === "Link")).toMatchObject({
			types: false,
			files: ["src/a.tsx", "src/b.ts"],
		});
		expect(router.find((entry) => entry.name === "LinkOptions")).toMatchObject({ types: true });
		expect(router.find((entry) => entry.from === "@tanstack/react-router/ssr")).toMatchObject({ name: "*" });
		const react = scanImports(repository).get("react") ?? [];
		expect(react.map((entry) => [entry.name, entry.types])).toEqual([
			["ReactNode", true],
			["*", false],
		]);
		expect(
			scanImports(repository)
				.get("zod")
				?.map((entry) => `${entry.from} ${entry.name}`),
		).toEqual(["zod z", "zod/v4 *"]);
	});

	it("skips text that only looks like an import, and the generated route tree", () => {
		const names = [...scanImports(repository).values()].flat().map((entry) => entry.name);
		expect(names).not.toContain("notCounted");
		expect(names).not.toContain("generated");
	});

	it("files a module with no package under its types, and fails on a package the manifest doesn't list", () => {
		expect(
			packageImports(repository)
				.get("@types/k6")
				?.map((entry) => entry.name),
		).toEqual(["default", "sleep"]);
		expect(() => packageImports(tree({ "src/c.ts": 'import x from "left-pad";' }))).toThrow(
			"src/c.ts imports left-pad, which package.json doesn't list",
		);
	});
});

describe("the tables", () => {
	it("lists every package by files, with its most imported names merged across its modules", () => {
		const rows = cells(importsTable(repository));
		expect(rows.map((row) => row[0])).toEqual(["@tanstack/react-router", "zod", "@types/k6", "react", "knip"]);
		expect(rows[1]).toEqual(["zod", "2", "2", "* as … (1), z (1)"]);
		expect(rows[4]?.[1]).toBe("–");
	});

	it("shows one package's names, with the module when it has several", () => {
		const rows = cells(packageImportsTable(repository, "@tanstack/react-router"));
		expect(rows[0]).toEqual(["Link", "@tanstack/react-router", "value", "2", "src/a.tsx"]);
		expect(cells(packageImportsTable(repository, "react"))).toContainEqual(["ReactNode", "type", "1", "src/a.tsx"]);
	});

	it("is what a lesson's directive names, and fails for a package that isn't there or that nothing imports", () => {
		const embed = embedder(repository);
		expect(cells(embed("table", "imports:zod")[0] as Block)).toHaveLength(2);
		expect(embed("table", "imports")[0]?.kind).toBe("table");
		expect(() => embed("table", "imports:lodash")).toThrow("no package lodash");
		expect(() => embed("table", "imports:knip")).toThrow("no code imports knip");
		expect(() => embed("table", "packages:zod")).toThrow("no table packages:zod");
	});
});
