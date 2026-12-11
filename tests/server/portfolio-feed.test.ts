import { eq } from "drizzle-orm";
import { JSDOM } from "jsdom";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { portfolioPost } from "@/server/db/schema";
import { feedLocale, journalFeed, journalFeedPaths } from "@/server/portfolio/feed";
import { listFeed } from "@/server/portfolio/public";
import { textResponse } from "@/server/seo/response";
import { PORTFOLIO_FIXTURES } from "../../scripts/lib/portfolio-fixtures.ts";
import { seedPortfolio } from "../../scripts/seed/portfolio.ts";
import { createTestDb } from "../utils/test-db";

/** The journal's Atom feed (decision 0497) over the seeded portfolio and its fixtures. */
let env: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
	env = await createTestDb();
	await seedPortfolio(
		async (sql, params) => {
			const result = await env.client.query<Record<string, unknown>>(sql, params);
			return { rows: result.rows, rowCount: result.affectedRows ?? 0 };
		},
		{ with: PORTFOLIO_FIXTURES },
	);
}, 60_000);
afterAll(() => env.close());

const ATOM = "http://www.w3.org/2005/Atom";
const SITE = "http://localhost:3000";

/** The feed parsed as XML: a malformed feed fails here, as a reader would reject it. */
async function parsed(locale: "en" | "ne") {
	const xml = await journalFeed(env.db, locale);
	const doc = new JSDOM(xml, { contentType: "application/xml" }).window.document;
	expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
	const feed = doc.documentElement;
	const child = (parent: Element, name: string) =>
		Array.from(parent.children).filter((each) => each.namespaceURI === ATOM && each.localName === name);
	const text = (parent: Element, name: string) => child(parent, name)[0]?.textContent ?? null;
	return { xml, feed, child, text, entries: child(feed, "entry") };
}

describe("the journal's feed", () => {
	it("answers at /feed.xml in English and /ne/feed.xml in Nepali, nowhere else", async () => {
		expect(journalFeedPaths()).toEqual(["/feed.xml", "/ne/feed.xml"]);
		expect(feedLocale("/feed.xml")).toBe("en");
		expect(feedLocale("/ne/feed.xml")).toBe("ne");
		const answer = (path: string) =>
			textResponse(new Request(`${SITE}${path}`), journalFeedPaths(), "application/atom+xml", () => "<feed/>");
		const feed = await answer("/ne/feed.xml");
		expect(feed.status).toBe(200);
		expect(feed.headers.get("content-type")).toBe("application/atom+xml; charset=utf-8");
		expect((await answer("/de/feed.xml")).status).toBe(404);
	});

	it("is a valid Atom feed of the published posts, newest first", async () => {
		const { feed, child, text, entries } = await parsed("en");
		expect(feed.namespaceURI).toBe(ATOM);
		expect(feed.localName).toBe("feed");
		expect(feed.getAttribute("xml:lang")).toBe("en");
		expect(text(feed, "id")).toBe(`${SITE}/feed.xml`);
		expect(text(feed, "title")).toMatch(/^Journal · /);
		const links = child(feed, "link").map((link) => [link.getAttribute("rel"), link.getAttribute("href")]);
		expect(links).toEqual([
			["self", `${SITE}/feed.xml`],
			["alternate", `${SITE}/journal`],
		]);
		expect(text(child(feed, "author")[0] as Element, "name")).toBeTruthy();

		const { posts } = await listFeed(env.db, "en");
		expect(posts).toHaveLength(4);
		expect(entries).toHaveLength(posts.length);
		const published = entries.map((entry) => Date.parse(text(entry, "published") ?? ""));
		expect(published).toEqual([...published].sort((a, b) => b - a));
		// The feed changed when its newest edit did.
		const updated = entries.map((entry) => Date.parse(text(entry, "updated") ?? ""));
		expect(Date.parse(text(feed, "updated") ?? "")).toBe(Math.max(...updated));
		for (const [index, entry] of entries.entries()) {
			const post = posts[index];
			const url = `${SITE}/journal/${post?.slug}`;
			// Every element RFC 4287 requires, and an id that never changes with the title.
			expect(text(entry, "id")).toBe(url);
			expect(child(entry, "link")[0]?.getAttribute("href")).toBe(url);
			expect(text(entry, "title")).toBe(post?.title);
			expect(text(entry, "summary")).toBe(post?.excerpt);
			expect(updated[index]).toBeGreaterThanOrEqual(published[index] ?? 0);
			expect(child(entry, "category").map((each) => each.getAttribute("term"))).toEqual(post?.tags);
		}
	});

	it("in Nepali, links a post written in English to its English page and marks its text (decision 0493)", async () => {
		const { feed, child, text, entries } = await parsed("ne");
		expect(feed.getAttribute("xml:lang")).toBe("ne");
		expect(text(feed, "id")).toBe(`${SITE}/ne/feed.xml`);
		expect(child(feed, "link")[1]?.getAttribute("href")).toBe(`${SITE}/ne/journal`);
		const { posts } = await listFeed(env.db, "ne");
		for (const [index, entry] of entries.entries()) {
			const post = posts[index];
			const nepali = post?.written.includes("ne") ?? false;
			expect(text(entry, "id")).toBe(`${SITE}${nepali ? "/ne" : ""}/journal/${post?.slug}`);
			// A post without a Nepali title shows the English one, marked as English.
			expect(entry.getAttribute("xml:lang")).toBe(post?.lang ?? null);
		}
	});

	// Last: it changes a seeded post.
	it("escapes what a post's text holds and drops the characters XML forbids", async () => {
		const [post] = await env.db
			.select({ slug: portfolioPost.slug, title: portfolioPost.title })
			.from(portfolioPost)
			.where(eq(portfolioPost.status, "published"))
			.limit(1);
		if (!post) throw new Error("no published post seeded");
		await env.db
			.update(portfolioPost)
			.set({ title: { ...post.title, en: `Tags <b> & "quotes"\u0001 'here'` } })
			.where(eq(portfolioPost.slug, post.slug));
		const { xml, text, entries } = await parsed("en");
		expect(xml).toContain("<title>Tags &lt;b&gt; &amp; &quot;quotes&quot; &apos;here&apos;</title>");
		expect(entries.map((entry) => text(entry, "title"))).toContain(`Tags <b> & "quotes" 'here'`);
	});
});
