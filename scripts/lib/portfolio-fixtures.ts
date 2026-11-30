/**
 * Test fixtures for the portfolio (decision 0340): rows the owner's content
 * doesn't have yet (articles, a job, a skill, a step, quotes), so the tests
 * and the e2e review still cover the journal, an article and the about page's
 * lists. Never seeded outside tests: `seedPortfolio(query, { with: PORTFOLIO_FIXTURES })`.
 * Run by Node directly (type stripping): relative `.ts` imports only.
 */
import type {
	CapabilityRecord,
	CaseStudyBlock,
	ExperienceRecord,
	PostRecord,
	ProcessStepRecord,
	ProfileRecord,
	TestimonialRecord,
} from "./portfolio-data/types.ts";

/** A fixture article: a heading and a paragraph in both languages. */
const article = (slug: string, title: string, publishedAt: string): PostRecord => ({
	slug,
	title: { en: title, ne: `${title} (ने)` },
	excerpt: { en: `The excerpt of ${title}.`, ne: `${title} को सार।` },
	publishedAt,
	tags: ["fixture"],
	body: [
		{ kind: "heading", text: { en: "A heading", ne: "एउटा शीर्षक" } },
		{ kind: "paragraph", text: { en: `The body of ${title}.`, ne: `${title} को मुख्य भाग।` } },
	],
});

/** The fixture articles, newest first: the home shows the first three, and each one's "next" is the one after it. */
const FIXTURE_POSTS: PostRecord[] = [
	article("fixture-article-one", "Fixture article one", "2026-04-01"),
	article("fixture-article-two", "Fixture article two", "2026-03-01"),
	article("fixture-article-three", "Fixture article three", "2026-02-01"),
	article("fixture-article-four", "Fixture article four", "2026-01-01"),
];

/** The block kinds no case study of the owner's has yet (a quote, uploaded pictures), plus code, for the story of every block. */
export const FIXTURE_BLOCKS: CaseStudyBlock[] = [
	{ kind: "quote", text: { en: "A fixture quote.", ne: "फिक्स्चर उद्धरण।" }, cite: "Fixture Person" },
	{
		kind: "code",
		language: "ts",
		caption: { en: "A fixture snippet.", ne: "फिक्स्चर कोड।" },
		code: "export const fixture = (value: number) => value * 2;",
	},
	{ kind: "gallery", captions: [{ en: "A fixture picture", ne: "फिक्स्चर तस्बिर" }] },
];

/** The profile's texts the owner hasn't written yet, for the stories of the sections that show them (intro, impact). */
export const FIXTURE_PROFILE_TEXT = {
	headline: [{ en: "A fixture headline", ne: "फिक्स्चर शीर्षक" }],
	intro: { en: "A fixture intro.", ne: "फिक्स्चर परिचय।" },
	manifesto: { en: "A fixture manifesto.", ne: "फिक्स्चर घोषणा।" },
	principles: [
		{ title: { en: "A fixture principle", ne: "फिक्स्चर सिद्धान्त" }, body: { en: "Its body.", ne: "यसको भाग।" } },
	],
	impact: [{ value: 3, format: "number", label: { en: "Fixture metric", ne: "फिक्स्चर अङ्क" } }],
} satisfies Partial<ProfileRecord>;

/** Everything the tests add to the owner's content: pass it as `seedPortfolio`'s `with`. */
export const PORTFOLIO_FIXTURES = {
	posts: FIXTURE_POSTS,
	experience: [
		{
			id: "fixture-job",
			company: "Fixture Company",
			role: { en: "Fixture role", ne: "फिक्स्चर भूमिका" },
			start: "2025-01",
			end: null,
			location: { en: "Fixture place", ne: "फिक्स्चर ठाउँ" },
			summary: { en: "A fixture job.", ne: "फिक्स्चर काम।" },
		},
	] satisfies ExperienceRecord[],
	capabilities: [
		{
			id: "fixture-skill",
			title: { en: "Fixture skill", ne: "फिक्स्चर सीप" },
			summary: { en: "A fixture skill.", ne: "फिक्स्चर सीप।" },
			skills: ["One", "Two"],
		},
	] satisfies CapabilityRecord[],
	processSteps: [
		{
			id: "fixture-step",
			title: { en: "Fixture step", ne: "फिक्स्चर चरण" },
			body: { en: "A fixture step.", ne: "फिक्स्चर चरण।" },
			outputs: [{ en: "An output", ne: "एउटा नतिजा" }],
		},
	] satisfies ProcessStepRecord[],
	testimonials: [
		{
			id: "fixture-quote-a",
			quote: { en: "Fixture quote A.", ne: "फिक्स्चर उद्धरण क।" },
			name: "Fixture Person A",
			role: { en: "Fixture role", ne: "फिक्स्चर भूमिका" },
			company: "Fixture Company",
		},
		{
			id: "fixture-quote-b",
			quote: { en: "Fixture quote B.", ne: "फिक्स्चर उद्धरण ख।" },
			name: "Fixture Person B",
			role: { en: "Fixture role", ne: "फिक्स्चर भूमिका" },
			company: "Fixture Company",
		},
	] satisfies TestimonialRecord[],
};
