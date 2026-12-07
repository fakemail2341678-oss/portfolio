/**
 * A reviewed page's concrete URL (e2e/support/pages.ts): its `path`, a seeded row's id or slug, or the
 * sitemap's URL for its pattern. Shared by the browser review and the no-JavaScript review.
 */
import { KHARCHA_DEMO_INVITE_TOKEN } from "../../scripts/seed/kharcha.ts"; // @kharcha
import { E2E } from "../harness/config.ts";
import { marqueeFixturePath } from "../harness/tmdb.ts"; // @marquee
import type { Harness } from "./fixtures.ts";
import { type ReviewedPage, routePattern, SEEDED_ITEM_SLUG, SEEDED_PUBLISHED_SLUG } from "./pages.ts";

let sitemapPaths: Promise<string[]> | undefined;
/** English paths listed in /sitemap.xml (read once per worker). */
const fromSitemap = () => {
	sitemapPaths ??= fetch(new URL("/sitemap.xml", E2E.baseURL))
		.then((response) => response.text())
		.then((xml) =>
			[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
				.map((match) => new URL(match[1] ?? "", E2E.baseURL).pathname)
				.filter((path) => !path.startsWith("/ne/") && path !== "/ne"),
		);
	return sitemapPaths;
};

// marquee:start
/** How long the app keeps Marquee's curation (`TTL_MS` in src/server/marquee/controls.ts). */
const CURATION_TTL_MS = 30_000;

/** Waits until the app serves `path` (anything but a 404), asking once a second. */
async function servedWithin(path: string, timeout: number) {
	const until = Date.now() + timeout;
	while ((await fetch(new URL(path, E2E.baseURL))).status === 404 && Date.now() < until) {
		await new Promise((resolve) => setTimeout(resolve, 1_000));
	}
}
// marquee:end

export async function resolvePath(page: ReviewedPage, harness: Harness) {
	if (page.path) return page.path;
	if (!page.params) return page.route;
	if (page.params.from === "test-crud-id") {
		return page.route.replace("$id", await harness.testCrudId(SEEDED_ITEM_SLUG));
	}
	if (page.params.from === "seeded-slug") return page.route.replace("$slug", SEEDED_PUBLISHED_SLUG);
	// portfolio:start
	if (page.params.from === "portfolio-project-id") {
		return page.route.replace("$id", await harness.portfolioId("project", "taskline"));
	}
	if (page.params.from === "portfolio-post-id") {
		return page.route.replace("$id", await harness.portfolioId("post", "fixture-article-one"));
	}
	// portfolio:end
	// kharcha:start
	if (page.params.from === "kharcha-expense-id") {
		return page.route.replace("$expenseId", await harness.kharchaExpenseId(E2E.users.kharcha.email));
	}
	if (page.params.from === "kharcha-invite") {
		// The lookup is rate limited per visitor (30 in 10 minutes); the review opens it far more often from one address.
		await harness.resetRateLimits();
		return page.route.replace("$token", KHARCHA_DEMO_INVITE_TOKEN);
	}
	if (page.params.from === "kharcha-thread") {
		const ids = await harness.kharchaThreadIds(E2E.users.kharcha.email);
		const path = page.route.replace("$groupId", ids.groupId).replace("$personId", ids.personId);
		return page.params.tab ? `${path}?tab=${page.params.tab}` : path;
	}
	// kharcha:end
	// taskline:start
	if (page.params.from === "taskline-project-id") {
		return page.route.replace("$id", await harness.tasklineProjectId("WEB"));
	}
	if (page.params.from === "taskline-sprint-id") {
		return page.route
			.replace("$ws", "team")
			.replace("$key", "APP")
			.replace("$sprintId", await harness.tasklineSprintId("APP", page.params.state));
	}
	// taskline:end
	// apps:start
	if (page.params.from === "note-id") return page.route.replace("$noteId", (await harness.reviewNote("member")).id);
	if (page.params.from === "shared-note-token") {
		return page.route.replace("$token", (await harness.reviewNote("member")).token);
	}
	if (page.params.from === "link-id") return page.route.replace("$linkId", (await harness.reviewLink("member")).id);
	if (page.params.from === "habit-data") {
		await harness.reviewHabit("member");
		return page.route;
	}
	if (page.params.from === "habit-id") return page.route.replace("$habitId", (await harness.reviewHabit("member")).id);
	if (page.params.from === "form-data") {
		await harness.reviewForm("member");
		return page.route;
	}
	if (page.params.from === "form-id") return page.route.replace("$formId", (await harness.reviewForm("member")).id);
	if (page.params.from === "form-slug") return page.route.replace("$slug", (await harness.reviewForm("member")).slug);
	// apps:end
	// marquee:start (a block: Biome moves a line's marker off an opening brace, decision 0244)
	if (page.params.from === "marquee") return marqueeFixturePath(page.params.page);
	if (page.params.from === "marquee-source-id")
		return page.route.replace("$id", await harness.marqueeSourceId("Server 1"));
	if (page.params.from === "marquee-party") return page.route.replace("$code", await harness.marqueeParty());
	if (page.params.from === "marquee-curated") {
		const curated = await harness.marqueeCurated();
		const path = page.route.replace(page.params.id === "slug" ? "$slug" : "$id", curated[page.params.id]);
		// The app keeps Marquee's curation for 30 s (src/server/marquee/controls.ts): a page read before the
		// harness added the review's collection answers 404 for it until then. Wait for the public page.
		if (page.params.id === "slug") await servedWithin(path, CURATION_TTL_MS + 5_000);
		return path;
	}
	// marquee:end
	const pattern = routePattern(page.route);
	const path = (await fromSitemap()).find((candidate) => pattern.test(candidate));
	if (!path) throw new Error(`no sitemap URL matches ${page.route}`);
	return path;
}
