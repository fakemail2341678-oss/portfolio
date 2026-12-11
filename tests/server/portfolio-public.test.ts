import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { NO_SOURCE } from "@/features/portfolio/lib/links";
import * as schema from "@/server/db/schema";
import * as portfolio from "@/server/portfolio/public";
import { projects as ownerProjects } from "../../scripts/lib/portfolio-data/projects/index.ts";
import { PORTFOLIO_FIXTURES } from "../../scripts/lib/portfolio-fixtures.ts";
import { seedPortfolio } from "../../scripts/seed/portfolio.ts";
import { createTestDb } from "../utils/test-db";

/**
 * The public pages' reads (src/server/portfolio/public.ts, decision 0176) over
 * the owner's seeded content plus the test fixtures (articles, a job, quotes): published rows only, resolved to one language,
 * drafts only in a preview, and English text on a Nepali page marked lang=en.
 */

let testDb: Awaited<ReturnType<typeof createTestDb>>;
const services = () => ({ db: testDb.db, imageStore: null });
beforeAll(async () => {
	testDb = await createTestDb();
	await seedPortfolio(
		async (sql, params) => {
			const result = await testDb.client.query<Record<string, unknown>>(sql, params);
			return { rows: result.rows, rowCount: result.affectedRows ?? 0 };
		},
		{ with: PORTFOLIO_FIXTURES },
	);
}, 60_000);
afterAll(() => testDb.close());

describe("public portfolio reads", () => {
	it("the profile, in each language", async () => {
		const en = await portfolio.getProfile(services(), { locale: "en" });
		const ne = await portfolio.getProfile(services(), { locale: "ne" });
		expect(en).toMatchObject({ name: "Amrit Kuikel", initials: "AK", portrait: null, resume: null });
		expect(ne.name).toBe("अमृत कुइकेल");
		// The name in the other language, for the Person's alternateName.
		expect(en.alternateNames).toEqual(["अमृत कुइकेल"]);
		expect(ne.alternateNames).toEqual(["Amrit Kuikel"]);
		expect(ne).not.toHaveProperty("lang");
		expect(en.updated).toBe(new Date().getUTCFullYear());
	});

	it("the home page in one read: four featured projects in display order, the newest three posts", async () => {
		const home = await portfolio.getHome(services(), { locale: "en" });
		expect(home.featured).toHaveLength(4);
		// The four products, then the small apps (decision 0366).
		expect(home.projectCount).toBe(ownerProjects.length);
		expect(home.posts.map((post) => post.slug)).toEqual([
			"fixture-article-one",
			"fixture-article-two",
			"fixture-article-three",
		]);
		expect(home.posts[0]?.readingMinutes).toBeGreaterThanOrEqual(1);
		expect(home.experience[0]?.end).toBeNull();
		expect(home.skills.length).toBeGreaterThan(0);
		expect(home.process.length).toBeGreaterThan(0);
		expect(home.testimonials).toHaveLength(2);
	});

	it("a case study with its place and the next one; a draft only in a preview", async () => {
		const detail = await portfolio.getProject(services(), "taskline", { locale: "en" });
		expect(detail).toMatchObject({
			index: 1,
			total: ownerProjects.length,
			draft: false,
			project: { title: "Taskline" },
		});
		expect(detail?.project.body[0]).toMatchObject({ id: "block-1", type: "chapter" });
		expect(detail?.project.cover).toMatchObject({ seed: "taskline", image: null });
		// The seeded source links, as the fact sheet shows them (decision 0476).
		const seeded = ownerProjects.find((project) => project.slug === "taskline")?.source ?? NO_SOURCE;
		expect(detail?.project.source).toEqual(seeded);

		await testDb.db
			.update(schema.portfolioProject)
			.set({ status: "draft" })
			.where(eq(schema.portfolioProject.slug, "marquee"));
		expect(await portfolio.getProject(services(), "marquee", { locale: "en" })).toBeNull();
		const preview = await portfolio.getProject(services(), "marquee", { locale: "en", drafts: true });
		expect(preview).toMatchObject({ draft: true, total: ownerProjects.length });
		expect((await portfolio.listProjects(services(), { locale: "en" })).map((project) => project.slug)).not.toContain(
			"marquee",
		);
		await testDb.db
			.update(schema.portfolioProject)
			.set({ status: "published" })
			.where(eq(schema.portfolioProject.slug, "marquee"));
	});

	it("an article as sanitized HTML with the next older one; unknown slugs are null", async () => {
		const detail = await portfolio.getPost(services(), "fixture-article-three", { locale: "ne" });
		expect(detail?.post.body).toContain("<h2>");
		expect(detail?.post.body).not.toContain("<script");
		// dateModified: a day, never before the publication.
		expect(detail?.post.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
		expect((detail?.post.updatedAt ?? "") >= (detail?.post.publishedAt ?? "")).toBe(true);
		expect(detail?.next?.slug).toBe("fixture-article-four");
		expect(await portfolio.getPost(services(), "no-such-post", { locale: "en" })).toBeNull();
	});

	it("a draft previewed before anything is published links to no next one (it would be a 404)", async () => {
		const post = schema.portfolioPost;
		const hidden = await testDb.db
			.update(post)
			.set({ status: "draft" })
			.where(eq(post.status, "published"))
			.returning({ id: post.id });
		const preview = await portfolio.getPost(services(), "fixture-article-three", { locale: "en", drafts: true });
		expect(preview).toMatchObject({ draft: true, next: null });
		const ids = hidden.map((row) => row.id);
		await testDb.db.update(post).set({ status: "published" }).where(inArray(post.id, ids));
	});

	it("shows English where Nepali is missing, marked lang=en", async () => {
		await testDb.db
			.update(schema.portfolioTestimonial)
			.set({ quote: { en: "Untranslated quote", ne: "" }, role: { en: "CTO", ne: "" } })
			.where(eq(schema.portfolioTestimonial.name, "Fixture Person A"));
		const { testimonials } = await portfolio.getAbout(services(), { locale: "ne" });
		const untranslated = testimonials.find((testimonial) => testimonial.name === "Fixture Person A");
		expect(untranslated).toMatchObject({ quote: "Untranslated quote", lang: "en" });
		expect(testimonials.find((testimonial) => testimonial.name === "Fixture Person B")).not.toHaveProperty("lang");
	});

	it("names the languages a case study and an article are written in, for their head and the sitemap (decision 0493)", async () => {
		const project = schema.portfolioProject;
		const post = schema.portfolioPost;
		const [taskline] = await testDb.db.select().from(project).where(eq(project.slug, "taskline"));
		const [article] = await testDb.db.select().from(post).where(eq(post.slug, "fixture-article-two"));
		if (!taskline || !article) throw new Error("the seeded rows are missing");
		// Every seeded row is written in both.
		expect((await portfolio.getProject(services(), "taskline", { locale: "ne" }))?.written).toEqual(["en", "ne"]);
		// A summary without Nepali: the case study is English only, whatever its blocks say.
		await testDb.db
			.update(project)
			.set({ summary: { en: taskline.summary.en, ne: " " } })
			.where(eq(project.id, taskline.id));
		// A body without Nepali: the article is English only, though its title has Nepali.
		await testDb.db
			.update(post)
			.set({ body: { en: article.body.en, ne: "" } })
			.where(eq(post.id, article.id));
		expect((await portfolio.getProject(services(), "taskline", { locale: "ne" }))?.written).toEqual(["en"]);
		expect((await portfolio.getPost(services(), "fixture-article-two", { locale: "ne" }))?.written).toEqual(["en"]);
		const sitemap = await portfolio.listSitemap(testDb.db);
		const written = (rows: ReadonlyArray<{ slug: string; written: string[] }>, slug: string) =>
			rows.find((row) => row.slug === slug)?.written;
		expect(written(sitemap.projects, "taskline")).toEqual(["en"]);
		expect(written(sitemap.posts, "fixture-article-two")).toEqual(["en"]);
		expect(written(sitemap.posts, "fixture-article-one")).toEqual(["en", "ne"]);
		await testDb.db.update(project).set({ summary: taskline.summary }).where(eq(project.id, taskline.id));
		await testDb.db.update(post).set({ body: article.body }).where(eq(post.id, article.id));
	});

	it("hides unpublished testimonials", async () => {
		await testDb.db
			.update(schema.portfolioTestimonial)
			.set({ published: false })
			.where(eq(schema.portfolioTestimonial.name, "Fixture Person B"));
		const { testimonials } = await portfolio.getAbout(services(), { locale: "en" });
		expect(testimonials.map((testimonial) => testimonial.name)).not.toContain("Fixture Person B");
	});
});
