import type { Decorator } from "@storybook/react-vite";
import { localizedValue, resolveLocalized } from "@/lib/i18n/localized";
import type { SafeHtml } from "@/lib/safe-html";
import { getLocale } from "@/paraglide/runtime";
import { proseToHtml, toStoredBlocks } from "../../../../scripts/lib/portfolio-content.ts";
import { profile as ownerProfile, projects } from "../../../../scripts/lib/portfolio-data/index.ts";
import {
	FIXTURE_BLOCKS,
	FIXTURE_PROFILE_TEXT,
	PORTFOLIO_FIXTURES,
} from "../../../../scripts/lib/portfolio-fixtures.ts";
import { NO_SOURCE } from "../lib/links";
import { readingMinutes } from "../lib/reading-time";
import { otherNames } from "../lib/structured-data";
import type { Experience, Post, Profile, Project, ProjectSummary, Skill } from "../types";

/**
 * Story support for portfolio components: the token scope they need, and the
 * owner's content (scripts/lib/portfolio-data, what `pnpm db:seed portfolio`
 * writes) with the test fixtures for what it lacks yet (scripts/lib/portfolio-fixtures.ts),
 * shaped like the public reads' results, in the toolbar's language at
 * render time. Stories render synchronously, so they skip the server.
 */

/** Dawn in Kathmandu (06:12 on 23 October 2026, UTC+5:45): stories render the alpenglow, the same every run. */
export const STORY_NOW = "2026-10-23T00:27:00.000Z";

/** Wraps a story in `.himal` (tokens, canvas) like the portfolio's layout does. */
export const withPortfolioCanvas: Decorator = (Story) => (
	<div className="himal hm-canvas">
		<Story />
	</div>
);

const { posts, capabilities, experience, processSteps, testimonials } = PORTFOLIO_FIXTURES;
const profile = { ...ownerProfile, ...FIXTURE_PROFILE_TEXT };

const ids = <T,>(list: ReadonlyArray<T>, prefix: string) =>
	list.map((item, index) => ({ ...item, id: `${prefix}-${index}` }));

/** The demo content in the current locale. Call inside a story's render. */
export function demo() {
	const locale = getLocale();
	const summaryOf = ({
		cover,
		body: _body,
		links: _links,
		source: _source,
		...record
	}: (typeof projects)[number]): ProjectSummary => ({
		...resolveLocalized(record, locale),
		cover: { ...cover, seed: record.slug, image: null },
	});
	const summaries = projects.map(summaryOf);
	const allProjects: Project[] = projects.map((record) => ({
		...summaryOf(record),
		links: resolveLocalized(record.links, locale),
		source: record.source ?? NO_SOURCE,
		body: resolveLocalized(toStoredBlocks(record.body), locale),
		gallery: [],
		appSlug: null, // @apps
	}));
	const allPosts: Post[] = posts.map(({ body, ...record }) => {
		const html = proseToHtml(body, locale);
		return {
			...resolveLocalized(record, locale),
			body: html as SafeHtml,
			readingMinutes: readingMinutes(html),
			updatedAt: record.publishedAt,
			cover: null,
		};
	});
	// The first case study's blocks with the kinds it lacks: every block kind, for the case study's story.
	const everyBlock = resolveLocalized(toStoredBlocks([...(projects[0]?.body ?? []), ...FIXTURE_BLOCKS]), locale);
	const { availability, updated, ...person } = profile;
	const resolved: Profile = {
		...resolveLocalized(person, locale),
		alternateNames: otherNames(person.name, localizedValue(person.name, locale)),
		availability: resolveLocalized(availability, locale),
		updated,
		portrait: null,
		resume: null,
		seo: { title: "", description: "", image: null },
		// Dawn in Kathmandu (06:12 NPT), so stories show the alpenglow; Portfolio/Art shows every phase.
		generatedAt: STORY_NOW,
	};
	return {
		profile: resolved,
		projects: allProjects,
		summaries,
		capabilities: resolveLocalized(capabilities, locale) satisfies Skill[],
		experience: resolveLocalized(experience, locale) satisfies Experience[],
		processSteps: resolveLocalized(ids(processSteps, "step"), locale),
		testimonials: resolveLocalized(testimonials, locale),
		posts: allPosts,
		everyBlock,
	};
}
