/**
 * The portfolio's content, the owner's (`pnpm db:seed portfolio`, decision 0303), also written by the e2e
 * harness and `pnpm dev:local`/`setup:local`, so `/` is never empty (decision 0176). Plain SQL
 * through an injected `query`, like ./core.ts (tested on PGlite).
 *
 * Idempotent and never destructive: once a profile exists the owner's content
 * is theirs, and nothing is written.
 *
 * Run by Node directly (type stripping): relative `.ts` imports only.
 */
import { proseToHtml, toStoredBlocks } from "../lib/portfolio-content.ts";
import * as ownerContent from "../lib/portfolio-data/index.ts";
import type {
	CapabilityRecord,
	ExperienceRecord,
	PostRecord,
	ProcessStepRecord,
	ProfileRecord,
	ProjectRecord,
	TestimonialRecord,
} from "../lib/portfolio-data/types.ts";
import { type Seed, type SeedQuery, sqlStableId, stableId, VOLUME_DOMAIN } from "./kit.ts";

const json = (value: unknown) => JSON.stringify(value);
/** The old fixture order: newest year first, the file's order breaking ties. */
const displayOrder = (list: ReadonlyArray<ProjectRecord>) =>
	list
		.map((project, order) => ({ project, order }))
		.sort((a, b) => b.project.year - a.project.year || a.order - b.order)
		.map(({ project }) => project);

const noon = (date: string) => `${date}T12:00:00Z`;

/**
 * Whether the database has the projects' `source` column (migration 0079, decision 0476). The seed
 * writes both shapes, as the release before a migration must: the upgrade test runs it on the
 * schema before that migration.
 */
async function hasSourceColumn(query: SeedQuery): Promise<boolean> {
	const { rows } = await query(
		`select 1 from information_schema.columns
		 where table_schema = current_schema() and table_name = 'portfolio_project' and column_name = 'source'`,
	);
	return rows.length > 0;
}

/** Writes a project unless its slug is taken; true when it made the row. */
async function insertProject(
	query: SeedQuery,
	project: ProjectRecord,
	sortOrder: number,
	now: Date,
	withSource: boolean,
): Promise<boolean> {
	const { rowCount } = await query(
		`insert into "portfolio_project" ("id", "slug", "title", "client", "year", "disciplines", "role", "duration",
			"summary", "stack", "links", "metrics", "blocks", "motif", "glyph", "featured", "sort_order", "status", "published_at")
		 values ($1, $2, $3, $4::jsonb, $5, $6, $7::jsonb, $8::jsonb, $9::jsonb, $10, $11::jsonb, $12::jsonb, $13::jsonb,
			$14, $15, $16, $17, 'published', $18)
		 on conflict ("slug") do nothing`,
		[
			stableId("portfolio-project", project.slug),
			project.slug,
			project.title,
			json(project.client),
			project.year,
			project.disciplines,
			json(project.role),
			json(project.duration),
			json(project.summary),
			project.stack,
			json(project.links),
			json(project.metrics),
			json(toStoredBlocks(project.body)),
			project.cover.motif,
			project.cover.glyph,
			project.featured,
			sortOrder,
			now.toISOString(),
		],
	);
	if (rowCount && withSource && project.source)
		await query(`update "portfolio_project" set "source" = $2::jsonb where "slug" = $1`, [
			project.slug,
			json(project.source),
		]);
	// apps:start
	// Its own statement: the column is the apps layer's, and pnpm strip-demo drops it with the layer.
	if (rowCount && project.appSlug)
		await query(`update "portfolio_project" set "app_slug" = $2 where "slug" = $1`, [project.slug, project.appSlug]);
	// apps:end
	return (rowCount ?? 0) > 0;
}

async function insertPost(query: SeedQuery, post: PostRecord) {
	await query(
		`insert into "portfolio_post" ("id", "slug", "title", "excerpt", "body", "tags", "status", "published_at")
		 values ($1, $2, $3::jsonb, $4::jsonb, $5::jsonb, $6, 'published', $7)
		 on conflict ("slug") do nothing`,
		[
			stableId("portfolio-post", post.slug),
			post.slug,
			json(post.title),
			json(post.excerpt),
			json({ en: proseToHtml(post.body, "en"), ne: proseToHtml(post.body, "ne") }),
			post.tags,
			noon(post.publishedAt),
		],
	);
}

/** Everything the seed writes; tests and the e2e harness add rows of their own (`with`, scripts/lib/portfolio-fixtures.ts). */
type PortfolioContent = {
	profile: ProfileRecord;
	projects: ProjectRecord[];
	posts: PostRecord[];
	experience: ExperienceRecord[];
	capabilities: CapabilityRecord[];
	processSteps: ProcessStepRecord[];
	testimonials: TestimonialRecord[];
};

/**
 * Writes the owner's profile, projects, posts and sections (and any `with` rows)
 * when there is no profile yet. Returns whether it wrote anything.
 */
export async function seedPortfolio(
	query: SeedQuery,
	{ now = new Date(), with: extra = {} }: { now?: Date; with?: Partial<PortfolioContent> } = {},
): Promise<{ seeded: boolean }> {
	const { profile, projects, posts, experience, capabilities, processSteps, testimonials }: PortfolioContent = {
		...ownerContent,
		...extra,
	};
	const existing = await query(`select 1 from "portfolio_profile" where "id" = 'profile'`);
	if (existing.rows.length > 0) return { seeded: false };

	await query(
		`insert into "portfolio_profile" ("id", "name", "initials", "role", "location", "timezone", "email",
			"availability_status", "availability_note", "headline", "intro", "manifesto", "bio", "principles", "impact",
			"socials", "toolbox", "since")
		 values ('profile', $1::jsonb, $2, $3::jsonb, $4::jsonb, $5, $6, $7, $8::jsonb, $9::jsonb, $10::jsonb, $11::jsonb,
			$12::jsonb, $13::jsonb, $14::jsonb, $15::jsonb, $16, $17)`,
		[
			json(profile.name),
			profile.initials,
			json(profile.role),
			json(profile.location),
			profile.timezone,
			profile.email,
			profile.availability.status,
			json(profile.availability.note),
			json(profile.headline),
			json(profile.intro),
			json(profile.manifesto),
			json(profile.bio),
			json(profile.principles),
			json(profile.impact),
			json(profile.socials),
			profile.toolbox,
			profile.since,
		],
	);

	const withSource = await hasSourceColumn(query);
	for (const [order, project] of displayOrder(projects).entries())
		await insertProject(query, project, order, now, withSource);
	for (const post of posts) await insertPost(query, post);

	// Current position first, then by end date.
	const byEnd = [...experience].sort((a, b) => (b.end ?? "9999-12").localeCompare(a.end ?? "9999-12"));
	for (const [order, entry] of byEnd.entries()) {
		await query(
			`insert into "portfolio_experience" ("company", "role", "start", "end", "location", "summary", "sort_order")
			 values ($1, $2::jsonb, $3, $4, $5::jsonb, $6::jsonb, $7)`,
			[entry.company, json(entry.role), entry.start, entry.end, json(entry.location), json(entry.summary), order],
		);
	}
	for (const [order, skill] of capabilities.entries()) {
		await query(
			`insert into "portfolio_skill" ("title", "summary", "skills", "sort_order") values ($1::jsonb, $2::jsonb, $3, $4)`,
			[json(skill.title), json(skill.summary), skill.skills, order],
		);
	}
	for (const [order, step] of processSteps.entries()) {
		await query(
			`insert into "portfolio_process_step" ("title", "body", "outputs", "sort_order")
			 values ($1::jsonb, $2::jsonb, $3::jsonb, $4)`,
			[json(step.title), json(step.body), json(step.outputs), order],
		);
	}
	for (const [order, testimonial] of testimonials.entries()) {
		await query(
			`insert into "portfolio_testimonial" ("quote", "name", "role", "company", "published", "sort_order")
			 values ($1::jsonb, $2, $3::jsonb, $4, true, $5)`,
			[json(testimonial.quote), testimonial.name, json(testimonial.role), testimonial.company, order],
		);
	}
	return { seeded: true };
}

/** The portfolio's content tables, emptied by `reset` (contact messages keep what visitors sent). */
const CONTENT_TABLES = [
	"portfolio_project",
	"portfolio_post",
	"portfolio_experience",
	"portfolio_skill",
	"portfolio_process_step",
	"portfolio_testimonial",
	"portfolio_profile",
];

/** The demo profile, projects, posts and sections; `--volume` fills the inbox and the journal. */
export const portfolioSeed: Seed = {
	name: "portfolio",
	about: "the portfolio's demo content, written only while there is no profile",
	needsPassword: false,
	run: async ({ query }) =>
		(await seedPortfolio(query)).seeded ? "demo content written" : "a profile exists; nothing written",
	// Empties the content tables, the owner's edits too: a reset never runs on production (kit.ts).
	reset: async (query) => {
		for (const table of CONTENT_TABLES) await query(`delete from "${table}"`);
		await query(`delete from "portfolio_contact_message" where "email" like $1`, [`%@${VOLUME_DOMAIN}`]);
	},
	volume: async (query, size) => {
		const messages = await query(
			`insert into "portfolio_contact_message" ("id", "name", "email", "message", "locale", "read_at", "archived_at", "created_at")
			 select ${sqlStableId("'volume-message-' || g")}, 'Sender ' || g, 'sender-' || g || '@${VOLUME_DOMAIN}',
				'Hello, message ' || g || ' about a project.', case when g % 3 = 0 then 'ne' else 'en' end,
				case when g % 2 = 0 then now() - (g || ' minutes')::interval end,
				case when g % 5 = 0 then now() - (g || ' minutes')::interval end, now() - (g || ' minutes')::interval
			 from generate_series(1, $1::int) g
			 on conflict do nothing`,
			[size],
		);
		const posts = await query(
			`insert into "portfolio_post" ("id", "slug", "title", "excerpt", "body", "tags", "status", "published_at", "created_at", "updated_at")
			 select ${sqlStableId("'volume-post-' || g")}, 'volume-post-' || g,
				jsonb_build_object('en', 'Volume post ' || g, 'ne', 'भोल्युम लेख ' || g),
				jsonb_build_object('en', 'An excerpt of post ' || g, 'ne', 'लेख ' || g || ' को सार'),
				jsonb_build_object('en', '<p>Post ' || g || '.</p>', 'ne', '<p>लेख ' || g || '।</p>'),
				array[(array['design', 'code', 'notes'])[1 + g % 3]],
				(case when g % 2 = 0 then 'published' else 'draft' end)::portfolio_status,
				case when g % 2 = 0 then now() - (g || ' hours')::interval end,
				now() - (g || ' hours')::interval, now() - (g || ' hours')::interval
			 from generate_series(1, $1::int) g
			 on conflict do nothing`,
			[size],
		);
		return `${messages.rowCount ?? 0} contact messages, ${posts.rowCount ?? 0} posts`;
	},
};
