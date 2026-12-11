import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { robotsTxt } from "@/server/seo/robots";
import { sitemapEntries, sitemapXml } from "@/server/seo/sitemap";
import { projects as ownerProjects } from "../../scripts/lib/portfolio-data/projects/index.ts"; // @portfolio
import { PORTFOLIO_FIXTURES } from "../../scripts/lib/portfolio-fixtures.ts"; // @portfolio
import { seedPortfolio } from "../../scripts/seed/portfolio.ts"; // @portfolio
import { INDEXABLE } from "../utils/indexable-pages";
import { createTestDb } from "../utils/test-db";

/** Pages with content read their entries from the database: the portfolio's content and its test fixtures are seeded. */
let env: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
	env = await createTestDb();
	// portfolio:start
	await seedPortfolio(
		async (sql, params) => {
			const result = await env.client.query<Record<string, unknown>>(sql, params);
			return { rows: result.rows, rowCount: result.affectedRows ?? 0 };
		},
		{ with: PORTFOLIO_FIXTURES },
	);
	// portfolio:end
}, 60_000);
afterAll(() => env.close());
const entries = () => sitemapEntries({ db: env.db });

afterEach(() => {
	overwriteGetLocale(() => "en");
});

describe("sitemap", () => {
	it("lists the home page and the portfolio's pages first", async () => {
		const paths = (await entries()).map((entry) => entry.path);
		// portfolio:start
		const projects = paths.filter((path) => path.startsWith("/work/"));
		const posts = paths.filter((path) => path.startsWith("/journal/"));
		// portfolio:end
		const expected = [
			"/",
			// portfolio:start
			"/work",
			...projects,
			"/about",
			"/journal",
			...posts,
			"/contact",
			// portfolio:end
		];
		// Generated features with public pages follow (pnpm new:feature --public).
		expect(paths.slice(0, expected.length)).toEqual(expected);
		// portfolio:start
		// Published rows only, in display order, each with its last change.
		expect(projects).toHaveLength(ownerProjects.length);
		expect(projects[0]).toBe("/work/taskline");
		expect(posts).toHaveLength(4);
		expect((await entries()).find((entry) => entry.path === "/work/taskline")?.lastmod).toBeInstanceOf(Date);
		// The pages that show them changed when they did (decision 0343).
		const byPath = new Map((await entries()).map((entry) => [entry.path, entry.lastmod]));
		for (const page of ["/", "/work", "/about", "/journal", "/contact"]) expect(byPath.get(page)).toBeInstanceOf(Date);
		const projectDates = projects.map((path) => byPath.get(path)?.getTime() ?? 0);
		expect(byPath.get("/work")?.getTime()).toBe(Math.max(...projectDates));
		// The home page lists the latest posts too: a new post changes it.
		const postDates = posts.map((path) => byPath.get(path)?.getTime() ?? 0);
		expect(byPath.get("/")?.getTime()).toBeGreaterThanOrEqual(Math.max(...postDates));
		// portfolio:end
	});

	it("lists exactly the indexable pages: each at its path, or once per published row (decision 0491)", async () => {
		const paths = (await entries()).map((entry) => entry.path);
		expect(new Set(paths).size, "a path listed twice").toBe(paths.length);
		// Each `$param` is one segment; the route with the most fixed segments wins (/app/marquee/about is no hub).
		const fixed = (to: string) => to.split("/").filter((part) => part && !part.startsWith("$")).length;
		const matches = (to: string, path: string) =>
			new RegExp(`^${to.replace(/\$[^/]+/g, "[^/]+")}$`).test(path.split("?")[0] ?? path);
		for (const path of paths) {
			const page = INDEXABLE.filter((each) => matches(each.to, path)).sort((a, b) => fixed(b.to) - fixed(a.to))[0];
			expect(page, `${path} is in the sitemap but not in INDEXABLE (tests/utils/indexable-pages.ts)`).toBeDefined();
			expect(typeof page?.sitemap === "object", `${path} is listed, yet its page says it isn't`).toBe(false);
		}
		for (const page of INDEXABLE.filter((each) => each.sitemap === undefined)) {
			expect(paths, `${page.label}: add ${page.path} to sitemapEntries(), or say why not in INDEXABLE`).toContain(
				page.path,
			);
		}
	});

	it("never lists private pages", async () => {
		const paths = (await entries()).map((entry) => entry.path);
		for (const path of paths) {
			expect(path).not.toMatch(
				/^\/(admin|login|register|sign-in-code|forgot-password|account|health|dev|reset-password|verify-email|api)/,
			);
		}
	});

	it("writes one <url> per page and language, each with every hreflang alternate", () => {
		const xml = sitemapXml([
			{ path: "/" },
			{ path: "/work?page=2&x=<1>" },
			{ path: "/work/momo", lastmod: new Date("2026-10-01T00:00:00Z") },
		]);
		expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<urlset')).toBe(true);
		expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
		expect(xml.match(/<url>/g)).toHaveLength(6);
		expect(xml).toContain("<loc>http://localhost:3000/</loc>");
		expect(xml).toContain("<loc>http://localhost:3000/ne/</loc>");
		expect(xml).toContain(
			"<url><loc>http://localhost:3000/ne/work/momo</loc><lastmod>2026-10-01T00:00:00.000Z</lastmod>" +
				'<xhtml:link rel="alternate" hreflang="en" href="http://localhost:3000/work/momo"/>' +
				'<xhtml:link rel="alternate" hreflang="ne" href="http://localhost:3000/ne/work/momo"/>' +
				'<xhtml:link rel="alternate" hreflang="x-default" href="http://localhost:3000/work/momo"/></url>',
		);
		// Query strings are XML-escaped.
		expect(xml).toContain("/work?page=2&amp;x=%3C1%3E</loc>");
		expect(xml).not.toMatch(/&(?!amp;|lt;|gt;|quot;|apos;)/);
	});

	it("lists a page written in English only once, with no alternates (decision 0493)", () => {
		const xml = sitemapXml([{ path: "/work/momo", written: ["en"] }]);
		expect(xml.match(/<url>/g)).toHaveLength(1);
		expect(xml).toContain("<url><loc>http://localhost:3000/work/momo</loc></url>");
		expect(xml).not.toContain("/ne/work/momo");
		expect(xml).not.toContain("hreflang");
	});
});

describe("robots.txt", () => {
	it("points to the sitemap and the journal's feeds, keeps crawlers out of the admin area and endpoints", () => {
		expect(robotsTxt()).toBe(
			[
				"User-agent: *",
				"Allow: /",
				"Disallow: /admin",
				"Disallow: /ne/admin",
				"Disallow: /api/",
				"Disallow: /_serverFn/",
				"",
				"Sitemap: http://localhost:3000/sitemap.xml",
				"Sitemap: http://localhost:3000/feed.xml", // @portfolio
				"Sitemap: http://localhost:3000/ne/feed.xml", // @portfolio
				"",
			].join("\n"),
		);
	});
});
