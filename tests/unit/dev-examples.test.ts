import { existsSync } from "node:fs";
import { type AnyRoute, createRouter, isNotFound } from "@tanstack/react-router";
import { describe, expect, it, vi } from "vitest";
import { EXAMPLES } from "@/features/dev/examples/lib/registry";
import type { RouterContext } from "@/router";
import { routeTree } from "@/routeTree.gen";
import { exampleCoverage, moduleOf, NO_EXAMPLE } from "../../scripts/learn/examples";
import { learnTree } from "../../scripts/learn/learn";

const router = createRouter({ routeTree, context: {} as RouterContext });
const exampleRoutes = (Object.values(router.routesById) as AnyRoute[])
	.map((route) => route.fullPath as string)
	.filter((path) => /^\/dev\/examples\/[^/$]+\/?$/.test(path))
	.map((path) => path.replace(/^\/dev\/examples\//, "").replace(/\/$/, ""));

describe("/dev/examples", () => {
	it("the index lists exactly the example routes", () => {
		expect([...new Set(exampleRoutes)].sort()).toEqual(EXAMPLES.map((example) => example.slug).sort());
	});

	it("covers every module named in the plan", () => {
		// 14 from Part 2, plus the recipes: idempotency keys (Task 28), list extras, caching,
		// background jobs and the contact form (Task 33). Task 31's command palette became
		// part of the admin shell in Task 36 (decision 0165); Task 37 added the kit pages (components, fields);
		// Task 102 added pacing, shortcuts and order keys (decision 0299); Task 106a the feed (decision 0307).
		expect(EXAMPLES).toHaveLength(25);
	});

	it("is complete: every module of the shared client code has a page, or a reason it has none (decision 0317)", () => {
		const coverage = exampleCoverage(learnTree());
		const without = [...coverage].filter(([, slugs]) => slugs.length === 0).map(([module]) => module);
		// A module with no page and no reason needs one of the two; a reason whose module got a page goes.
		expect(without).toEqual(Object.keys(NO_EXAMPLE).sort());
		for (const reason of Object.values(NO_EXAMPLE)) expect(reason.length).toBeGreaterThan(10);
		expect(coverage.get("src/components/forms")).toContain("forms");
		expect(coverage.get("src/lib/phone")).toEqual(["forms"]);
		expect(coverage.get("src/lib/structured-data")).toEqual(["seo"]);
	});

	it("counts folders and hooks as modules, never vendored or test files", () => {
		expect(moduleOf("src/components/data-table/data-table.tsx")).toBe("src/components/data-table");
		expect(moduleOf("src/components/rich-text-content.tsx")).toBe("src/components/rich-text-content");
		expect(moduleOf("src/hooks/use-feed.ts")).toBe("src/hooks/use-feed");
		expect(moduleOf("src/lib/list/url.ts")).toBe("src/lib/list");
		expect(moduleOf("src/components/ui/button.tsx")).toBeUndefined();
		expect(moduleOf("src/components/page/page.stories.tsx")).toBeUndefined();
		expect(moduleOf("src/features/dev/examples/schema.ts")).toBeUndefined();
	});

	it("each example's source file and guide exist", () => {
		for (const example of EXAMPLES) {
			expect(existsSync(example.source), example.source).toBe(true);
			expect(existsSync(example.guide), example.guide).toBe(true);
		}
	});

	// DEV_ROUTES is read once, when src/lib/dev-routes.ts loads (Vite inlines it in builds):
	// each case loads the guards again under its own env.
	const load = async (env: { DEV: boolean; VITE_DEV_ROUTES?: string }) => {
		vi.resetModules();
		vi.stubEnv("DEV", env.DEV);
		vi.stubEnv("VITE_DEV_ROUTES", env.VITE_DEV_ROUTES ?? "");
		const [{ Route }, { Route: sikai }, { assertDev }, { isAppError }] = await Promise.all([
			import("@/routes/dev/route"),
			// Sikai sits outside the /dev layout (decision 0449), so it carries the guard itself.
			import("@/routes/_sikai/route"),
			import("@/middleware/dev"),
			import("@/lib/errors"),
		]);
		return {
			beforeLoad: Route.options.beforeLoad as () => void,
			sikai: { beforeLoad: sikai.options.beforeLoad as () => void, staticData: sikai.options.staticData },
			assertDev,
			isAppError,
		};
	};
	const thrownBy = (fn: () => void) => {
		try {
			fn();
		} catch (error) {
			return error;
		}
		return undefined;
	};

	it("every /dev page is a 404 in a plain build", async () => {
		const { beforeLoad } = await load({ DEV: false });
		expect(isNotFound(thrownBy(beforeLoad))).toBe(true);
	});

	it("Sikai (/dev/learn) is a 404 in a plain build too, with no brand for the root to show", async () => {
		const { sikai } = await load({ DEV: false });
		expect(isNotFound(thrownBy(sikai.beforeLoad))).toBe(true);
		expect(sikai.staticData).toEqual({});
		const open = await load({ DEV: true });
		expect(thrownBy(open.sikai.beforeLoad)).toBeUndefined();
		expect(open.sikai.staticData).toHaveProperty("brand.id", "sikai");
	});

	it("is open in development, and in a build made with VITE_DEV_ROUTES=true (the e2e harness)", async () => {
		expect(thrownBy((await load({ DEV: true })).beforeLoad)).toBeUndefined();
		expect(thrownBy((await load({ DEV: false, VITE_DEV_ROUTES: "true" })).beforeLoad)).toBeUndefined();
	});

	it("dev-only server functions refuse with NOT_FOUND in a plain build", async () => {
		expect(thrownBy((await load({ DEV: true })).assertDev)).toBeUndefined();
		const { assertDev, isAppError } = await load({ DEV: false, VITE_DEV_ROUTES: "false" });
		const thrown = thrownBy(assertDev);
		expect(isAppError(thrown) && thrown.code).toBe("NOT_FOUND");
	});
});
