/**
 * The harness HTTP server:
 * - `POST /emails` stands in for Resend's API. The production server runs with
 *   EMAIL_PROVIDER=resend and RESEND_BASE_URL pointing here (the SDK reads it),
 *   so emails go through the real provider code and land in this inbox.
 * - `/e2e/*` lets tests read emails, reset rate limits, look up seeded rows and tell
 *   one harness run from the next.
 * - The stand-ins for the outside services (Cloudinary, Gemini, TMDB, Lichess), and
 *   `/e2e/faults`, which makes one of them fail for G41 (faults.ts).
 */
import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { SeedQuery } from "../../scripts/seed/kit.ts";
import { serveCloudinary } from "./cloudinary.ts";
import { E2E } from "./config.ts"; // @marquee
import { serveFaults } from "./faults.ts";
import { serveGemini } from "./gemini.ts";
import { serveLichess } from "./lichess.ts"; // @chaal
import { servePartyRelay } from "./marquee-relay.ts"; // @marquee
import { popularFixture, serveTmdb } from "./tmdb.ts"; // @marquee

export type CapturedEmail = { id: string; to: string; subject: string; text: string; html: string; tag?: string };

const readJson = async (request: IncomingMessage): Promise<Record<string, unknown>> => {
	const chunks: Buffer[] = [];
	for await (const chunk of request) chunks.push(chunk as Buffer);
	const body = Buffer.concat(chunks).toString("utf8");
	return body ? (JSON.parse(body) as Record<string, unknown>) : {};
};

const send = (response: ServerResponse, status: number, body: unknown) => {
	response.writeHead(status, { "content-type": "application/json" });
	response.end(JSON.stringify(body));
};

// apps:start
const ownerOf = async (query: SeedQuery, email: string | null) => {
	const { rows } = await query(`select "id" from "user" where "email" = $1`, [email]);
	const owner = rows[0]?.id;
	// The address comes from the query string and the error reaches the harness's log: newlines out.
	if (!owner) throw new Error(`no user ${email?.replace(/\n|\r/g, "")}`);
	return owner;
};

/**
 * A user's review note, made on first ask: a body with a heading and a list, tags, and
 * shared (its token is the public page's). For the editor and the shared page's review.
 */
async function reviewNote(query: SeedQuery, email: string | null) {
	const owner = await ownerOf(query, email);
	const { rows: found } = await query(
		`select "id", "share_token" as "token" from "note" where "owner_id" = $1 and "title" = 'Review note'`,
		[owner],
	);
	if (found[0]) return found[0];
	const { rows } = await query(
		`insert into "note" ("owner_id", "title", "body", "body_text", "tags", "pinned", "share_token")
		values ($1, 'Review note', '<h2>Packing</h2><ul><li><p>Boots</p></li><li><p>A long line of text that has to wrap on a phone without pushing the page sideways</p></li></ul>', 'Packing
Boots', '{trek,review}', true, $2)
		returning "id", "share_token" as "token"`,
		[owner, randomUUID().replaceAll("-", "")],
	);
	return rows[0];
}

/** A user's review link, made on first ask, with clicks from a few places over the last days. */
async function reviewLink(query: SeedQuery, email: string | null) {
	const owner = await ownerOf(query, email);
	const { rows: found } = await query(
		`select "id", "slug" from "link" where "owner_id" = $1 and "title" = 'Review link'`,
		[owner],
	);
	if (found[0]) return found[0];
	const slug = `review-${randomUUID().slice(0, 8)}`;
	const { rows } = await query(
		`insert into "link" ("owner_id", "slug", "target", "title") values ($1, $2, 'https://example.com/a/rather/long/path?with=query', 'Review link') returning "id", "slug"`,
		[owner, slug],
	);
	const link = rows[0];
	await query(
		`insert into "link_click" ("owner_id", "link_id", "at", "referrer_host", "country", "device")
		select $1, $2, now() - (n || ' hours')::interval, (array['news.example', null, 'social.example'])[n % 3 + 1], (array['NP', 'IN', null])[n % 3 + 1], (array['mobile', 'desktop', 'tablet'])[n % 3 + 1]
		from generate_series(1, 24) as n`,
		[owner, link?.id],
	);
	return link;
}

/** Today in the app's time zone, in SQL. */
const TODAY_SQL = `(now() at time zone 'Asia/Kathmandu')::date`;

/** A user's review habit, made on first ask: twice a day on weekdays, with ninety days of check-ins and gaps. */
async function reviewHabit(query: SeedQuery, email: string | null) {
	const owner = await ownerOf(query, email);
	const { rows: found } = await query(`select "id" from "habit" where "owner_id" = $1 and "name" = 'Review habit'`, [
		owner,
	]);
	if (found[0]) return found[0];
	const { rows } = await query(
		`insert into "habit" ("owner_id", "name", "color", "days", "target", "created_at")
		values ($1, 'Review habit', 'teal', 62, 2, now() - interval '400 days') returning "id"`,
		[owner],
	);
	const habit = rows[0];
	await query(
		`insert into "habit_checkin" ("habit_id", "owner_id", "day", "count")
		select $2, $1, ${TODAY_SQL} - n, case when n % 5 = 0 then 1 else 2 end
		from generate_series(1, 380) as n where n % 7 <> 3`,
		[owner, habit?.id],
	);
	return habit;
}

/** Questions of every kind for the review form (one long label, so the pages must wrap it). */
const REVIEW_FORM_FIELDS = [
	{
		id: "freview01",
		type: "short_text",
		label: "Your name",
		help: "As you'd like to be addressed",
		required: true,
		maxLength: 80,
	},
	{
		id: "freview02",
		type: "rating",
		label: "How was the trek overall?",
		help: "",
		required: true,
		lowLabel: "Poor",
		highLabel: "Superb",
	},
	{
		id: "freview03",
		type: "single_select",
		label: "Which route did you take, and would you recommend it to someone walking it for the first time?",
		help: "",
		required: false,
		options: [
			{ id: "oroute1", label: "Annapurna Circuit" },
			{ id: "oroute2", label: "Everest Base Camp" },
			{ id: "oroute3", label: "Langtang Valley" },
		],
		display: "radio",
	},
	{
		id: "freview04",
		type: "multi_select",
		label: "What did you bring?",
		help: "",
		required: false,
		options: [
			{ id: "obring1", label: "Poles" },
			{ id: "obring2", label: "A water filter" },
			{ id: "obring3", label: "Crampons" },
		],
		maxChoices: null,
	},
	{
		id: "freview05",
		type: "number",
		label: "Days on the trail",
		help: "",
		required: false,
		min: 1,
		max: 60,
		integer: true,
	},
	{ id: "freview06", type: "date", label: "When did you start?", help: "", required: false, min: null, max: null },
	{ id: "freview07", type: "email", label: "Email", help: "", required: false },
	{ id: "freview08", type: "long_text", label: "Anything else?", help: "", required: false, maxLength: 2000 },
	{ id: "freview09", type: "consent", label: "You may quote my answers.", help: "", required: false },
	{
		id: "freview10",
		type: "single_select",
		label: "Season",
		help: "",
		required: false,
		display: "dropdown",
		options: [
			{ id: "oseas01", label: "Spring" },
			{ id: "oseas02", label: "Autumn" },
		],
	},
];

/**
 * A user's review form, made on first ask: published, with a question of every kind and
 * a few responses (one with a long answer), for the builder, the results and /f/$slug.
 */
async function reviewForm(query: SeedQuery, email: string | null) {
	const owner = await ownerOf(query, email);
	const { rows: found } = await query(
		`select "id", "slug" from "form" where "owner_id" = $1 and "title" = 'Review form'`,
		[owner],
	);
	if (found[0]) return found[0];
	const slug = randomUUID().replaceAll("-", "").slice(0, 10);
	const { rows } = await query(
		`insert into "form" ("owner_id", "slug", "title", "description", "fields", "status", "published_at")
		values ($1, $2, 'Review form', 'A few questions about your last trek, so the next one goes better.', $3::jsonb, 'published', now())
		returning "id", "slug"`,
		[owner, slug, JSON.stringify(REVIEW_FORM_FIELDS)],
	);
	const form = rows[0];
	const long =
		"A long answer that has to wrap on a phone without pushing the page sideways, because nobody writes short notes about the mountains.";
	await query(
		`insert into "form_response" ("form_id", "owner_id", "data", "submitted_at")
		select $1, $2, jsonb_build_object(
			'freview01', 'Respondent ' || n,
			'freview02', n % 5 + 1,
			'freview03', (array['oroute1', 'oroute2', 'oroute3'])[n % 3 + 1],
			'freview04', jsonb_build_array('obring1'),
			'freview05', n + 3,
			'freview09', n % 2 = 0,
			'freview08', case when n = 1 then $3 else 'Fine' end
		), now() - (n || ' hours')::interval
		from generate_series(1, 8) as n`,
		[form?.id, owner, long],
	);
	return form;
}
// apps:end

/** The harness's routes that make their rows the first time they are asked for. */
const MADE_ON_FIRST_ASK = new Set<string>([
	"GET /e2e/note", // @apps
	"GET /e2e/link", // @apps
	"GET /e2e/habit", // @apps
	"GET /e2e/form", // @apps
	"POST /e2e/marquee-curated", // @marquee
	"POST /e2e/marquee-party", // @marquee
]);

let firstAsks: Promise<unknown> = Promise.resolve();
/** Runs `work` after every earlier one has ended, whatever their outcome. */
const oneAtATime = <T>(work: () => Promise<T>): Promise<T> => {
	const run = firstAsks.then(work, work);
	firstAsks = run.catch(() => undefined);
	return run;
};

/** `appPid`: the app server's process, once started (G35's soak samples its memory, decision 0404). */
export async function serveHarness(port: number, query: SeedQuery, build: string, appPid: () => number | undefined) {
	const emails: CapturedEmail[] = [];
	// New per start (a fresh database): tests key their saved sign-ins on it.
	const runId = randomUUID();

	const handle = async (request: IncomingMessage, response: ServerResponse) => {
		const url = new URL(request.url ?? "/", "http://harness");
		const route = `${request.method} ${url.pathname}`;
		try {
			// A fault a G41 test set comes first: it answers in the stand-in's place (faults.ts).
			if (await serveFaults(url, request, response)) return;
			if (await serveGemini(url, request, response)) return;
			if (await serveCloudinary(url, request, response)) return;
			if (serveTmdb(url, response)) return; // @marquee
			if (await serveLichess(url, request, response)) return; // @chaal
			if (route === "POST /emails") {
				const body = await readJson(request);
				const to = Array.isArray(body.to) ? String(body.to[0]) : String(body.to);
				const tags = Array.isArray(body.tags) ? (body.tags as Array<{ value?: string }>) : [];
				const email: CapturedEmail = {
					id: `e2e-${emails.length + 1}`,
					to: to.toLowerCase(),
					subject: String(body.subject ?? ""),
					text: String(body.text ?? ""),
					html: String(body.html ?? ""),
					...(tags[0]?.value ? { tag: tags[0].value } : {}),
				};
				emails.push(email);
				return send(response, 200, { id: email.id });
			}
			if (route === "GET /e2e/emails") {
				const to = url.searchParams.get("to")?.toLowerCase();
				return send(
					response,
					200,
					emails.filter((email) => !to || email.to === to),
				);
			}
			// `build`: the hash of the source the server was built from (build-hash.ts); `pnpm gates` stops a stale one.
			if (route === "GET /e2e/run") return send(response, 200, { id: runId, build, appPid: appPid() ?? null });
			if (route === "POST /e2e/reset-rate-limits") {
				await query(`delete from "rate_limit"`);
				return send(response, 200, { ok: true });
			}
			if (route === "GET /e2e/test-crud") {
				const { rows } = await query(`select "id", "slug", "status" from "test_crud" where "slug" = $1`, [
					url.searchParams.get("slug"),
				]);
				return send(response, rows[0] ? 200 : 404, rows[0] ?? { error: "not found" });
			}
			// portfolio:start
			if (route === "GET /e2e/portfolio") {
				const table = url.searchParams.get("kind") === "post" ? "portfolio_post" : "portfolio_project";
				const { rows } = await query(`select "id", "slug", "status" from "${table}" where "slug" = $1`, [
					url.searchParams.get("slug"),
				]);
				return send(response, rows[0] ? 200 : 404, rows[0] ?? { error: "not found" });
			}
			// portfolio:end
			// kharcha:start
			if (route === "POST /e2e/kharcha-recurring-due") {
				// Task 94: the newest recurring expense of an account, made due today (as if its last one
				// was a month ago), so the daily job makes it. Nothing else moves the server's clock.
				const { rows } = await query(
					`update "kh_recurring" r set "starts_on" = (current_date - interval '1 month')::date, "next_n" = 1,
					   "next_on" = current_date - 1, "paused_at" = null
					 where r."id" = (select r2."id" from "kh_recurring" r2 join "kh_person" p on p."id" = r2."owner_id"
					   join "user" u on u."id" = p."user_id" where u."id" = $1 order by r2."created_at" desc limit 1)
					 returning r."id"`,
					[url.searchParams.get("user")],
				);
				return send(response, rows[0] ? 200 : 404, rows[0] ?? { error: "not found" });
			}
			if (route === "GET /e2e/kharcha-expense") {
				// The Kharcha demo account's newest expense of its own (scripts/seed/kharcha.ts), for its page's review.
				const { rows } = await query(
					`select e."id" from "kh_expense" e join "kh_person" p on p."id" = e."created_by"
					 join "user" u on u."id" = p."user_id" where u."email" = $1 and e."group_id" is null
					 order by e."spent_on" desc, e."created_at" desc limit 1`,
					[url.searchParams.get("email")],
				);
				return send(response, rows[0] ? 200 : 404, rows[0] ?? { error: "not found" });
			}
			if (route === "GET /e2e/kharcha-threads") {
				// The demo account's group and a friend with an account (scripts/seed/kharcha.ts), for their threads' review.
				const { rows } = await query(
					`select m."group_id" as "groupId", f."friend_id" as "personId" from "kh_person" p
					 join "user" u on u."id" = p."user_id" join "kh_group_member" m on m."person_id" = p."id"
					 join "kh_friend" f on f."owner_id" = p."id" join "kh_person" o on o."id" = f."friend_id" and o."user_id" is not null
					 where u."email" = $1 order by o."display_name" limit 1`,
					[url.searchParams.get("email")],
				);
				return send(response, rows[0] ? 200 : 404, rows[0] ?? { error: "not found" });
			}
			// kharcha:end
			// taskline:start
			if (route === "GET /e2e/taskline-project") {
				// A team project's id (the old Kanban URLs redirect by id, decision 0210).
				const { rows } = await query(
					`select p."id" from "tl_project" p join "tl_workspace" w on w."id" = p."workspace_id" where w."kind" = 'team' and p."key" = $1`,
					[url.searchParams.get("key")],
				);
				return send(response, rows[0] ? 200 : 404, rows[0] ?? { error: "not found" });
			}
			if (route === "GET /e2e/taskline-sprint") {
				// A team project's sprint in a state (Task 52: the reports' review).
				const { rows } = await query(
					`select s."id" from "tl_sprint" s join "tl_project" p on p."id" = s."project_id" join "tl_workspace" w on w."id" = p."workspace_id"
					 where w."kind" = 'team' and p."key" = $1 and s."state" = $2 order by s."start_on" limit 1`,
					[url.searchParams.get("key"), url.searchParams.get("state")],
				);
				return send(response, rows[0] ? 200 : 404, rows[0] ?? { error: "not found" });
			}
			// taskline:end
			// marquee:start
			if (route === "GET /e2e/marquee-source") {
				const { rows } = await query(`select "id" from "pd_source" where "name"->>'en' = $1 limit 1`, [
					url.searchParams.get("name"),
				]);
				return send(response, rows[0] ? 200 : 404, rows[0] ?? { error: "not found" });
			}
			if (route === "POST /e2e/marquee-rank") {
				// Task 65a: today's standings, as the daily rollup would write them ({ "Server 4": 0.9, ... }).
				const scores = (await readJson(request)) as Record<string, number>;
				await query(`delete from "pd_source_stat"`);
				for (const [name, score] of Object.entries(scores)) {
					await query(
						`insert into "pd_source_stat" ("day", "source_id", "band", "plays", "score")
						 select current_date, "id", 'all', 50, $2 from "pd_source" where "name"->>'en' = $1`,
						[name, score],
					);
				}
				return send(response, 200, { ok: true });
			}
			if (route === "GET /e2e/marquee-title-fails") {
				const { rows } = await query(
					`select "source_id", "media", "tmdb_id", "failures", "skip_until" from "pd_source_title_fail"`,
				);
				return send(response, 200, rows);
			}
			if (route === "DELETE /e2e/marquee-rank") {
				await query(`delete from "pd_source_stat"`);
				await query(`delete from "pd_source_title_fail"`);
				return send(response, 200, { ok: true });
			}
			if (route === "POST /e2e/marquee-plays") {
				// Task 69: today's plays, earlier days' rollups and searches, for the overview.
				const title = popularFixture("movie", 0).id;
				const kinds = ["account", "guest", "anonymous"];
				for (const [index, kind] of kinds.entries()) {
					await query(
						`insert into "pd_play" ("id", "viewer_kind", "viewer_key", "source_id", "media", "tmdb_id", "failed", "watched_s")
						 select gen_random_uuid(), $1, $2, "id", 'movie', $3, $4, 1800 from "pd_source" where "name"->>'en' = 'Server 1'`,
						[kind, `e2e-plays-${index}`, title, index === 2],
					);
				}
				for (let day = 1; day < 24; day += 1) {
					await query(
						`insert into "pd_daily_stat" ("day", "account_plays", "guest_plays", "anonymous_plays", "failed", "viewers", "watched_s")
						 values (current_date - $1::int, $2, $3, $4, 1, $5, 7200) on conflict do nothing`,
						[day, 8 + (day % 7), 2 + (day % 3), 3 + (day % 5), 9 + (day % 6)],
					);
				}
				for (const [query_, count, zero] of [
					["e2e top search", 12, false],
					["e2e nothing found", 3, true],
				] as const) {
					await query(
						`insert into "pd_search_stat" ("day", "query", "count", "zero_results") values (current_date, $1, $2, $3) on conflict do nothing`,
						[query_, count, zero],
					);
				}
				return send(response, 200, { ok: true });
			}
			if (route === "DELETE /e2e/marquee-plays") {
				await query(`delete from "pd_play" where "viewer_key" like 'e2e-plays-%'`);
				await query(`delete from "pd_daily_stat"`);
				await query(`delete from "pd_search_stat" where "query" like 'e2e %'`);
				return send(response, 200, { ok: true });
			}
			if (route === "POST /e2e/marquee-curated") {
				// Task 69: a published collection of recorded titles, and a slot on the anime hub (so the home's flows don't see it).
				const titles = (["movie", "tv"] as const).map((media) => ({ media, id: popularFixture(media, 0).id }));
				const { rows: found } = await query(`select "id" from "pd_collection" where "slug" = 'e2e-review-picks'`);
				const collection = (found[0] ??
					(
						await query(
							`insert into "pd_collection" ("slug", "name", "published") values ('e2e-review-picks', $1::jsonb, true) returning "id"`,
							[JSON.stringify({ en: "Review picks", ne: "समीक्षाका छनोट" })],
						)
					).rows[0]) as { id: string };
				if (!found[0]) {
					for (const [position, title] of titles.entries()) {
						await query(
							`insert into "pd_collection_item" ("collection_id", "media", "tmdb_id", "position") values ($1, $2, $3, $4)`,
							[collection.id, title.media, title.id, position],
						);
					}
				}
				const first = titles[0];
				const { rows: slots } = await query(
					`select "id" from "pd_billboard" where "page" = 'anime' and "tmdb_id" = $1`,
					[first?.id],
				);
				const slot = (slots[0] ??
					(
						await query(
							`insert into "pd_billboard" ("page", "media", "tmdb_id", "tagline") values ('anime', $1, $2, $3::jsonb) returning "id"`,
							[first?.media, first?.id, JSON.stringify({ en: "The review's slot", ne: "" })],
						)
					).rows[0]) as { id: string };
				return send(response, 200, { slug: "e2e-review-picks", collection: collection.id, billboard: slot.id });
			}
			if (route === "POST /e2e/marquee-party") {
				// Task 69a: a party in its lobby, hosted by the admin, for the review's page.
				const title = popularFixture("movie", 0).id;
				const { rows: found } = await query(
					`select p."code" from "pd_party" p where p."code" = 'e2e-review-party' limit 1`,
				);
				if (found[0]) return send(response, 200, found[0]);
				const { rows: hosts } = await query(`select "id" from "user" where "email" = $1`, [E2E.users.admin.email]);
				const { rows: sources } = await query(`select "id" from "pd_source" order by "position" limit 1`);
				const host = hosts[0] as { id: string };
				const { rows: parties } = await query(
					`insert into "pd_party" ("code", "host_id", "media", "tmdb_id", "source_id", "expires_at")
					 values ('e2e-review-party', $1, 'movie', $2, $3, now() + interval '30 days') returning "id", "code"`,
					[host.id, title, (sources[0] as { id: string }).id],
				);
				const party = parties[0] as { id: string; code: string };
				await query(`insert into "pd_party_member" ("party_id", "user_id", "name") values ($1, $2, 'E2E Admin')`, [
					party.id,
					host.id,
				]);
				return send(response, 200, { code: party.code });
			}
			if (route === "POST /e2e/marquee-alert") {
				// Task 68: the daily check's alert, S1 E1–2 of a series, for an account's default profile.
				const body = (await readJson(request)) as { userId: string; tmdbId: number; title: string };
				const data = { title: { en: body.title, ne: "" }, poster: null, backdrop: null, name: "", airDate: null };
				await query(
					`insert into "pd_notification" ("profile_id", "tmdb_id", "season", "episode", "last_episode", "data")
					 select "id", $2, 1, 1, 2, $3::jsonb from "pd_profile" where "owner_id" = $1 and "is_default"`,
					[body.userId, body.tmdbId, JSON.stringify(data)],
				);
				return send(response, 200, { ok: true });
			}
			// marquee:end
			// chaal:start
			if (route === "DELETE /e2e/chaal-connections") {
				// Task 71: every flow starts with no Lichess connected; Task 73: and the default preferences.
				await query(`delete from "ch_connection"`);
				await query(`delete from "ch_preference"`);
				// Task 75: and no saved analyses.
				await query(`delete from "ch_analysis"`);
				// Task 79: no blocks, and the default settings (the server rereads them within 5 s).
				await query(`delete from "ch_block"`);
				await query(`delete from "ch_settings"`);
				// Task 84: nothing featured, the home's default order, no rollups.
				await query(`delete from "ch_featured"`);
				await query(`delete from "ch_home_section"`);
				await query(`delete from "ch_daily_stat"`);
				return send(response, 200, { ok: true });
			}
			// chaal:end
			// apps:start
			if (route === "GET /e2e/note") return send(response, 200, await reviewNote(query, url.searchParams.get("email")));
			if (route === "GET /e2e/link") return send(response, 200, await reviewLink(query, url.searchParams.get("email")));
			if (route === "GET /e2e/habit")
				return send(response, 200, await reviewHabit(query, url.searchParams.get("email")));
			if (route === "GET /e2e/form") return send(response, 200, await reviewForm(query, url.searchParams.get("email")));
			// apps:end
			return send(response, 404, { error: `no route ${route}` });
		} catch (error) {
			// The detail goes to the harness's own output (Playwright shows its stderr), not into the answer (0425).
			// The route is the request's method and path: line breaks out, so it can't forge a log line.
			console.error(`[e2e] ${route.replace(/\n|\r/g, "")} failed:`, error);
			return send(response, 500, { error: `${route} failed; the harness output has the detail` });
		}
	};
	const server = createServer((request, response) => {
		const { pathname } = new URL(request.url ?? "/", "http://harness");
		// Made on first ask (a select, then an insert): one at a time, or two workers asking at once
		// both find nothing and both insert.
		if (MADE_ON_FIRST_ASK.has(`${request.method} ${pathname}`)) void oneAtATime(() => handle(request, response));
		else void handle(request, response);
	});

	servePartyRelay(server, E2E.realtimeKey); // @marquee
	await new Promise<void>((resolve, reject) => {
		server.once("error", reject);
		server.listen(port, "127.0.0.1", resolve);
	});
	return {
		close: () =>
			new Promise<void>((resolve) => {
				server.close(() => resolve());
				server.closeAllConnections();
			}),
	};
}
