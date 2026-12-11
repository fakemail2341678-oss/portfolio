/**
 * The pages the browser review visits (e2e/review.spec.ts). Every route in
 * src/routeTree.gen.ts must be either reviewed or excluded here with a reason;
 * tests/unit/pages-review.test.ts fails otherwise, so a new route can't skip the review.
 *
 * Plain data without Playwright imports, so the unit test can read it.
 */

import type { E2EUser } from "../harness/config.ts";
import type { MarqueeFixturePage } from "../harness/tmdb.ts"; // @marquee

export type ReviewedPage = {
	/** The route's path as in FileRoutesByTo (`$param` segments included). */
	route: string;
	/** Who visits it; anonymous when unset. */
	as?: E2EUser;
	/** How a `$param` route gets a concrete URL (or give its `path`). */
	params?:
		| { from: "sitemap" }
		| { from: "test-crud-id" }
		| { from: "seeded-slug" }
		| { from: "portfolio-project-id" } // @portfolio
		| { from: "portfolio-post-id" } // @portfolio
		| { from: "taskline-project-id" } // @taskline
		| { from: "taskline-sprint-id"; state: "active" | "completed" } // @taskline
		| { from: "note-id" } // @apps
		| { from: "shared-note-token" } // @apps
		| { from: "link-id" } // @apps
		| { from: "habit-data" } // @apps
		| { from: "habit-id" } // @apps
		| { from: "form-data" } // @apps
		| { from: "form-id" } // @apps
		| { from: "form-slug" } // @apps
		| { from: "marquee"; page: MarqueeFixturePage } // @marquee
		| { from: "marquee-source-id" } // @marquee
		| { from: "marquee-party" } // @marquee
		| { from: "marquee-curated"; id: "slug" | "billboard" | "collection" } // @marquee
		| { from: "kharcha-expense-id" } // @kharcha
		| { from: "kharcha-thread"; tab?: "balances" | "totals" | "settings" } // @kharcha
		| { from: "kharcha-invite" }; // @kharcha
	/** The concrete path, when it isn't `route` (the not-found page, a fixed `$param`). */
	path?: string;
	/** The expected HTTP status when it isn't 200. */
	status?: 401 | 403 | 404 | 409 | 429 | 500 | 503;
	/** A name for pages reviewed more than once (e.g. a route as two users). */
	label?: string;
	/**
	 * The page keeps a stream open (Chaal's live boards, Task 82): the network never goes idle,
	 * so the review waits for the load and a quiet moment instead.
	 */
	live?: true;
};

/** A seeded Test CRUD item (scripts/seed/core.ts) for admin detail pages (a draft: every third item is). */
export const SEEDED_ITEM_SLUG = "momo-masterclass-1";
/** A seeded, published one, for the public detail page. */
export const SEEDED_PUBLISHED_SLUG = "thangka-painting-1";

export const REVIEWED_PAGES: ReadonlyArray<ReviewedPage> = [
	// The home page: the portfolio (a neutral landing page once it is stripped)
	{ route: "/" },
	// portfolio:start
	{ route: "/about" },
	{ route: "/contact" },
	{ route: "/work" },
	{ route: "/work/$slug", params: { from: "sitemap" } },
	{ route: "/journal" },
	{ route: "/journal/$slug", params: { from: "sitemap" } },
	// portfolio:end
	// Public pages outside any section
	{ route: "/health" },
	{ route: "/verify-email" },
	{ route: "/reset-password" },
	// The demo and references under /dev (the harness builds with VITE_DEV_ROUTES=true)
	{ route: "/dev" },
	{ route: "/dev/stack" },
	{ route: "/dev/test-crud" },
	{ route: "/dev/test-crud/$slug", params: { from: "seeded-slug" } },
	{ route: "/dev/forms" },
	{ route: "/dev/examples" },
	{ route: "/dev/docs" },
	// The lesson with the most code, and a note on every line of one region.
	{ route: "/dev/docs/$lesson", path: "/dev/docs/build-a-feature" },
	{ route: "/dev/docs/reference" },
	// Sikai, the course (decision 0449): its drawer, its first lesson, an exercise's step with its
	// expected changes (0453), a lesson with a flow and the glossary (0467), and a search that finds it.
	{ route: "/dev/learn" },
	{ route: "/dev/learn/$lesson", path: "/dev/learn/how-this-course-works" },
	{ route: "/dev/learn/$lesson", path: "/dev/learn/bookmarks-the-schemas", label: "exercise" },
	{ route: "/dev/learn/$lesson", path: "/dev/learn/a-page-end-to-end", label: "flow" },
	{ route: "/dev/learn/$lesson", path: "/dev/learn/words-this-course-uses", label: "glossary" },
	{ route: "/dev/learn/search", path: "/dev/learn/search?q=guard" },
	{ route: "/dev/examples/loader-query" },
	{ route: "/dev/examples/streaming" },
	{ route: "/dev/examples/filters" },
	{ route: "/dev/examples/feed" },
	{ route: "/dev/examples/masking" },
	{ route: "/dev/examples/forms" },
	{ route: "/dev/examples/components" },
	{ route: "/dev/examples/fields" },
	{ route: "/dev/examples/data-table" },
	{ route: "/dev/examples/optimistic" },
	{ route: "/dev/examples/preferences" },
	{ route: "/dev/examples/permissions" },
	{ route: "/dev/examples/attachments" },
	{ route: "/dev/examples/seo" },
	{ route: "/dev/examples/i18n" },
	{ route: "/dev/examples/idempotency" },
	{ route: "/dev/examples/errors" },
	// Every status page, from the server's failures (offline is the browser's: a preview), decision 0308.
	{ route: "/dev/examples/errors", path: "/dev/examples/errors?case=unauthorized", status: 401, label: "unauthorized" },
	{
		route: "/dev/examples/errors",
		path: "/dev/examples/errors?case=session-ended",
		status: 401,
		label: "session-ended",
	},
	{ route: "/dev/examples/errors", path: "/dev/examples/errors?case=forbidden", status: 403, label: "forbidden" },
	{ route: "/dev/examples/errors", path: "/dev/examples/errors?case=not-found", status: 404, label: "not-found" },
	{ route: "/dev/examples/errors", path: "/dev/examples/errors?case=conflict", status: 409, label: "conflict" },
	{ route: "/dev/examples/errors", path: "/dev/examples/errors?case=rate-limited", status: 429, label: "rate-limited" },
	{ route: "/dev/examples/errors", path: "/dev/examples/errors?case=crash", status: 500, label: "crash" },
	{ route: "/dev/examples/errors", path: "/dev/examples/errors?case=maintenance", status: 503, label: "maintenance" },
	{ route: "/dev/examples/errors", path: "/dev/examples/errors?case=feature-off", status: 403, label: "feature-off" },
	{ route: "/dev/examples/errors", path: "/dev/examples/errors?case=offline", label: "offline" },
	{ route: "/dev/examples/analytics" },
	{ route: "/dev/examples/list-extras" },
	{ route: "/dev/examples/caching" },
	{ route: "/dev/examples/background-jobs" },
	{ route: "/dev/examples/contact" },
	{ route: "/dev/examples/pacing" },
	{ route: "/dev/examples/shortcuts" },
	{ route: "/dev/examples/order-keys" },
	// A fixed in-memory task (src/server/examples/tasks.ts).
	{ route: "/dev/examples/masking/$id", path: "/dev/examples/masking/00000000-0000-4000-8000-000000000001" },
	// Signing in
	{ route: "/login" },
	{ route: "/register" },
	{ route: "/forgot-password" },
	{ route: "/sign-in-code" },
	// A guest is sent here from account pages; a visitor sees the same offer.
	{ route: "/upgrade" },
	// Account and admin
	{ route: "/account", as: "member" },
	// Without the emailed token it only explains where the link comes from (nothing is deleted).
	{ route: "/account/delete", as: "member" },
	{ route: "/admin", as: "admin" },
	{ route: "/admin", as: "member", status: 403, label: "forbidden" },
	{ route: "/admin/test-crud", as: "admin" },
	{ route: "/admin/test-crud/new", as: "admin" },
	{ route: "/admin/test-crud/$id", as: "admin", params: { from: "test-crud-id" } },
	{ route: "/admin/roles", as: "admin" },
	{ route: "/admin/roles/permissions", as: "admin" },
	{ route: "/admin/users", as: "admin" },
	{ route: "/admin/audit", as: "admin" },
	{ route: "/admin/settings/appearance", as: "admin" },
	// The editor's roles don't include audit:read (decision 0132).
	{ route: "/admin/audit", as: "editor", status: 403, label: "forbidden" },
	// portfolio:start
	{ route: "/admin/portfolio/profile", as: "admin" },
	{ route: "/admin/portfolio/projects", as: "admin" },
	{ route: "/admin/portfolio/projects/new", as: "admin" },
	{ route: "/admin/portfolio/projects/$id", as: "admin", params: { from: "portfolio-project-id" } },
	{ route: "/admin/portfolio/journal", as: "admin" },
	{ route: "/admin/portfolio/journal/new", as: "admin" },
	{ route: "/admin/portfolio/journal/$id", as: "admin", params: { from: "portfolio-post-id" } },
	{ route: "/admin/portfolio/experience", as: "admin" },
	{ route: "/admin/portfolio/skills", as: "admin" },
	{ route: "/admin/portfolio/process", as: "admin" },
	{ route: "/admin/portfolio/testimonials", as: "admin" },
	{ route: "/admin/portfolio/messages", as: "admin" },
	{ route: "/admin/media", as: "admin" },
	// The demo editor writes the portfolio but doesn't read the inbox.
	{ route: "/admin/portfolio/messages", as: "editor", status: 403, label: "forbidden" },
	// portfolio:end
	// apps:start
	// The showcase apps (decision 0187): landings for visitors, the app for a user.
	{ route: "/apps" },
	{ route: "/apps/notes" },
	{ route: "/apps/notes", as: "member", label: "notes" },
	{ route: "/apps/notes/$noteId", as: "member", params: { from: "note-id" } },
	// Public to anyone with the link: reviewed signed out.
	{ route: "/apps/notes/s/$token", params: { from: "shared-note-token" } },
	{ route: "/apps/links" },
	{ route: "/apps/links", as: "member", label: "links" },
	{ route: "/apps/links/$linkId", as: "member", params: { from: "link-id" } },
	{ route: "/apps/habits" },
	{ route: "/apps/habits", as: "member", label: "habits", params: { from: "habit-data" } },
	{ route: "/apps/habits/$habitId", as: "member", params: { from: "habit-id" } },
	{ route: "/apps/forms" },
	{ route: "/apps/forms", as: "member", label: "forms", params: { from: "form-data" } },
	{ route: "/apps/forms/$formId", as: "member", params: { from: "form-id" } },
	{ route: "/apps/forms/$formId/results", as: "member", params: { from: "form-id" } },
	// A published form, for anyone with the link (signed out).
	{ route: "/f/$slug", params: { from: "form-slug" } },
	{ route: "/admin/apps", as: "admin" },
	{ route: "/admin/links", as: "admin" },
	// apps:end
	// taskline:start
	// Taskline (decision 0208): the landing and its sign-in pages for visitors; the app as a team member (the admin
	// is on the seeded demo team) and as an account with neither the team nor a sandbox.
	{ route: "/app/taskline" },
	{ route: "/app/taskline/sign-in" },
	{ route: "/app/taskline/sign-up" },
	{ route: "/app/taskline/home", as: "admin" },
	{ route: "/app/taskline/home", as: "editor", label: "no team" },
	{ route: "/app/taskline/account", as: "admin" },
	// The inbox and "My settings" (Task 50).
	{ route: "/app/taskline/inbox", as: "admin" },
	{ route: "/app/taskline/inbox", as: "admin", path: "/app/taskline/inbox?filter=all", label: "everything" },
	{ route: "/app/taskline/settings", as: "admin" },
	{ route: "/app/taskline/$ws/projects", as: "admin", path: "/app/taskline/team/projects" },
	{ route: "/app/taskline/$ws/p/$key", as: "admin", path: "/app/taskline/team/p/WEB" },
	// The views and the task (Task 48): the admin leads nothing but holds taskline:manage, so the lead's settings open.
	{ route: "/app/taskline/$ws/p/$key/board", as: "admin", path: "/app/taskline/team/p/WEB/board" },
	{
		route: "/app/taskline/$ws/p/$key/board",
		as: "admin",
		path: "/app/taskline/team/p/WEB/board?swimlanes=assignee",
		label: "swimlanes",
	},
	{ route: "/app/taskline/$ws/p/$key/list", as: "admin", path: "/app/taskline/team/p/WEB/list" },
	{
		route: "/app/taskline/$ws/p/$key/list",
		as: "admin",
		path: "/app/taskline/team/p/WEB/list?group=status",
		label: "grouped",
	},
	// More views and finding things (Task 51)
	{ route: "/app/taskline/$ws/p/$key/calendar", as: "admin", path: "/app/taskline/team/p/WEB/calendar" },
	{
		route: "/app/taskline/$ws/p/$key/calendar",
		as: "admin",
		path: "/app/taskline/team/p/WEB/calendar?mode=week&by=start",
		label: "a week by start date",
	},
	// Timeline, milestones and dependencies (Task 54): the demo team's WEB has milestones and dependencies.
	{ route: "/app/taskline/$ws/p/$key/timeline", as: "admin", path: "/app/taskline/team/p/WEB/timeline" },
	{
		route: "/app/taskline/$ws/p/$key/timeline",
		as: "admin",
		path: "/app/taskline/team/p/WEB/timeline?zoom=day&group=milestone",
		label: "days by milestone",
	},
	{
		route: "/app/taskline/$ws/p/$key/timeline",
		as: "admin",
		path: "/app/taskline/team/p/APP/timeline?zoom=month&group=assignee",
		label: "months by assignee",
	},
	{ route: "/app/taskline/$ws/p/$key/milestones", as: "admin", path: "/app/taskline/team/p/WEB/milestones" },
	{
		route: "/app/taskline/$ws/p/$key/milestones",
		as: "admin",
		path: "/app/taskline/team/p/APP/milestones",
		label: "none yet",
	},
	// Sprints and backlog (Task 52): the demo team's APP plans in sprints.
	{ route: "/app/taskline/$ws/p/$key/backlog", as: "admin", path: "/app/taskline/team/p/APP/backlog" },
	{
		route: "/app/taskline/$ws/p/$key/backlog",
		as: "admin",
		path: "/app/taskline/team/p/WEB/backlog",
		label: "sprints off",
	},
	{
		route: "/app/taskline/$ws/p/$key/sprints/$sprintId",
		as: "admin",
		params: { from: "taskline-sprint-id", state: "active" },
	},
	{
		route: "/app/taskline/$ws/p/$key/sprints/$sprintId",
		as: "admin",
		params: { from: "taskline-sprint-id", state: "completed" },
		label: "completed",
	},
	// Time tracking (Task 53): the admin is on the demo team, whose seed logged time on WEB and APP.
	{ route: "/app/taskline/$ws/timesheet", as: "admin", path: "/app/taskline/team/timesheet" },
	{ route: "/app/taskline/$ws/p/$key/time", as: "admin", path: "/app/taskline/team/p/WEB/time" },
	{
		route: "/app/taskline/$ws/p/$key/time",
		as: "admin",
		path: "/app/taskline/team/p/WEB/time?by=member",
		label: "by member",
	},
	{ route: "/app/taskline/$ws/search", as: "admin", path: "/app/taskline/team/search" },
	{ route: "/app/taskline/$ws/search", as: "admin", path: "/app/taskline/team/search?q=design", label: "results" },
	{ route: "/app/taskline/home", as: "admin", path: "/app/taskline/home?show=all", label: "assigned and watched" },
	{ route: "/app/taskline/$ws/t/$ref", as: "admin", path: "/app/taskline/team/t/WEB-1" },
	{
		route: "/app/taskline/$ws/p/$key/settings/general",
		as: "admin",
		path: "/app/taskline/team/p/WEB/settings/general",
	},
	{
		route: "/app/taskline/$ws/p/$key/settings/members",
		as: "admin",
		path: "/app/taskline/team/p/WEB/settings/members",
	},
	{
		route: "/app/taskline/$ws/p/$key/settings/workflow",
		as: "admin",
		path: "/app/taskline/team/p/WEB/settings/workflow",
	},
	{ route: "/app/taskline/$ws/p/$key/settings/labels", as: "admin", path: "/app/taskline/team/p/WEB/settings/labels" },
	// Custom fields (Task 55): the demo team has a workspace field and WEB fields of its own.
	{ route: "/app/taskline/$ws/p/$key/settings/fields", as: "admin", path: "/app/taskline/team/p/WEB/settings/fields" },
	{
		route: "/app/taskline/$ws/p/$key/settings/fields",
		as: "admin",
		path: "/app/taskline/team/p/OPS/settings/fields",
		label: "none of its own",
	},
	// Automations (Task 56): the demo team's WEB has rules of its own, a workspace rule and runs; OPS has none of its own.
	{
		route: "/app/taskline/$ws/p/$key/settings/automations",
		as: "admin",
		path: "/app/taskline/team/p/WEB/settings/automations",
	},
	{
		route: "/app/taskline/$ws/p/$key/settings/automations",
		as: "admin",
		path: "/app/taskline/team/p/OPS/settings/automations",
		label: "none of its own",
	},
	{ route: "/app/taskline/$ws/p/$key/settings/trash", as: "admin", path: "/app/taskline/team/p/WEB/settings/trash" },
	// Reports (Task 57): the demo team's WEB has work of every kind; OPS is small and private.
	{ route: "/app/taskline/$ws/p/$key/reports", as: "admin", path: "/app/taskline/team/p/WEB/reports" },
	{
		route: "/app/taskline/$ws/p/$key/reports",
		as: "admin",
		path: "/app/taskline/team/p/OPS/reports?range=4w",
		label: "small, four weeks",
	},
	{
		route: "/app/taskline/$ws/t/$ref",
		as: "admin",
		path: "/app/taskline/team/t/WEB-9999",
		status: 404,
		label: "unknown task",
	},
	{
		route: "/app/taskline/$ws/projects",
		as: "admin",
		path: "/app/taskline/nope/projects",
		status: 404,
		label: "unknown workspace",
	},
	// The admin's Taskline (Task 49).
	{ route: "/admin/taskline", as: "admin" },
	{ route: "/admin/taskline/projects", as: "admin" },
	{ route: "/admin/taskline/projects/new", as: "admin" },
	{ route: "/admin/taskline/projects/$id", as: "admin", params: { from: "taskline-project-id" } },
	{ route: "/admin/taskline/projects/$id/members", as: "admin", params: { from: "taskline-project-id" } },
	{ route: "/admin/taskline/projects/$id/workflow", as: "admin", params: { from: "taskline-project-id" } },
	{ route: "/admin/taskline/projects/$id/labels", as: "admin", params: { from: "taskline-project-id" } },
	{ route: "/admin/taskline/members", as: "admin" },
	{ route: "/admin/taskline/invitations", as: "admin" },
	{ route: "/admin/taskline/workflows", as: "admin" },
	{ route: "/admin/taskline/fields", as: "admin" },
	{ route: "/admin/taskline/automations", as: "admin" },
	{ route: "/admin/taskline/templates", as: "admin" },
	{ route: "/admin/taskline/reports", as: "admin" },
	{ route: "/admin/taskline/settings", as: "admin" },
	{ route: "/admin/taskline/activity", as: "admin" },
	{ route: "/admin/taskline/timesheets", as: "admin" },
	{ route: "/admin/taskline/timesheets/utilization", as: "admin" },
	// taskline:end
	// marquee:start
	// Marquee (decision 0228): its pages for visitors, in its own frame (Task 61), the hubs and a title (Task 62).
	{ route: "/app/marquee" },
	{ route: "/app/marquee/$hub", path: "/app/marquee/movies", label: "movies" },
	{ route: "/app/marquee/$hub", path: "/app/marquee/series", label: "series" },
	{ route: "/app/marquee/$hub", path: "/app/marquee/anime", label: "anime" },
	{ route: "/app/marquee/$type/$id", params: { from: "marquee", page: "movie" }, label: "movie" },
	{ route: "/app/marquee/$type/$id", params: { from: "marquee", page: "series" }, label: "series" },
	{ route: "/app/marquee/$type/$id/credits", params: { from: "marquee", page: "credits" } },
	{ route: "/app/marquee/person/$id", params: { from: "marquee", page: "person" } },
	{ route: "/app/marquee/collection/$id", params: { from: "marquee", page: "collection" } },
	{ route: "/app/marquee/watch/$type/$id", params: { from: "marquee", page: "watch-movie" }, label: "movie" },
	{ route: "/app/marquee/watch/$type/$id", params: { from: "marquee", page: "watch-series" }, label: "series" },
	{ route: "/app/marquee/about" },
	// Search and Discover (Task 66): empty, with results, with nothing found; Discover as it opens and filtered.
	{ route: "/app/marquee/search", label: "empty" },
	{ route: "/app/marquee/search", path: "/app/marquee/search?q=star", label: "results" },
	{ route: "/app/marquee/search", path: "/app/marquee/search?q=star&tab=people", label: "people" },
	{ route: "/app/marquee/search", path: "/app/marquee/search?q=qzxv+no+such+title", label: "nothing found" },
	{ route: "/app/marquee/discover", label: "default" },
	{ route: "/app/marquee/discover", path: "/app/marquee/discover?type=series&sort=rating", label: "filtered" },
	// The library and profiles (Task 67): signed out they say how they start; as a viewer, each tab.
	{ route: "/app/marquee/library/$tab", path: "/app/marquee/library/list", label: "signed out" },
	{ route: "/app/marquee/library/$tab", path: "/app/marquee/library/list", as: "viewer", label: "my list" },
	{ route: "/app/marquee/library/$tab", path: "/app/marquee/library/favourites", as: "viewer", label: "favourites" },
	{ route: "/app/marquee/library/$tab", path: "/app/marquee/library/continue", as: "viewer", label: "continue" },
	{ route: "/app/marquee/library/$tab", path: "/app/marquee/library/history", as: "viewer", label: "history" },
	{ route: "/app/marquee/profiles", label: "signed out" },
	{ route: "/app/marquee/profiles", as: "viewer", label: "viewer" },
	{ route: "/app/marquee/schedule", label: "signed out" },
	{ route: "/app/marquee/schedule", as: "viewer", label: "viewer" },
	// A visitor is sent to sign-in, a guest to sign-up (0249): only an account has the page.
	{ route: "/app/marquee/account", as: "viewer", label: "viewer" },
	{ route: "/app/marquee/sign-in" },
	{ route: "/app/marquee/sign-up" },
	{ route: "/app/marquee/$", path: "/app/marquee/no/such/page", status: 404, label: "unknown page" },
	{ route: "/admin/marquee/player-lab", as: "admin" },
	// The admin's Marquee, part one (Task 65): sources, takedowns, reports, settings.
	{ route: "/admin/marquee/sources", as: "admin" },
	{ route: "/admin/marquee/sources/new", as: "admin" },
	{ route: "/admin/marquee/sources/$id", as: "admin", params: { from: "marquee-source-id" } },
	{ route: "/admin/marquee/titles", as: "admin" },
	{ route: "/admin/marquee/titles/new", as: "admin" },
	{ route: "/admin/marquee/reports", as: "admin" },
	{ route: "/admin/marquee/settings", as: "admin" },
	// Task 69: the overview, curation and the layout, and a curated collection's page.
	{ route: "/admin/marquee", as: "admin" },
	{ route: "/admin/marquee/billboard", as: "admin" },
	{ route: "/admin/marquee/billboard/new", as: "admin" },
	{ route: "/admin/marquee/billboard/$id", as: "admin", params: { from: "marquee-curated", id: "billboard" } },
	{ route: "/admin/marquee/collections", as: "admin" },
	{ route: "/admin/marquee/collections/new", as: "admin" },
	{ route: "/admin/marquee/collections/$id", as: "admin", params: { from: "marquee-curated", id: "collection" } },
	{ route: "/admin/marquee/layout", as: "admin" },
	{ route: "/app/marquee/c/$slug", params: { from: "marquee-curated", id: "slug" } },
	// Task 69a: a party's page, before and after taking a seat.
	{ route: "/app/marquee/party/$code", params: { from: "marquee-party" }, label: "signed out" },
	{ route: "/app/marquee/party/$code", params: { from: "marquee-party" }, as: "viewer", label: "viewer" },
	// marquee:end
	// chaal:start
	// Chaal (decision 0254): Task 71's lab, and its own pages in its frame (Task 73, decision 0259).
	{ route: "/admin/chaal/lab", as: "admin" },
	// Task 79: the admin's settings, connections and blocks, and the API's health.
	{ route: "/admin/chaal/settings", as: "admin" },
	{ route: "/admin/chaal/connections", as: "admin" },
	{ route: "/admin/chaal/blocks", as: "admin" },
	{ route: "/admin/chaal/health", as: "admin" },
	// Task 84: the overview and curation.
	{ route: "/admin/chaal", as: "admin" },
	{ route: "/admin/chaal/curation", as: "admin" },
	{ route: "/app/chaal" },
	{ route: "/app/chaal", as: "viewer", label: "viewer" },
	{ route: "/app/chaal/about" },
	// The analysis board (Task 75): empty, at a position (drawn on the server), and the tablebase's.
	{ route: "/app/chaal/analysis" },
	{
		route: "/app/chaal/analysis",
		// After 1. e4: a position the fake Lichess's explorer has recorded (pnpm lichess:record), so the
		// loader's read is in the server's HTML; an unrecorded one is refused and the browser asks again (0335).
		path: "/app/chaal/analysis?moves=e2e4&orientation=black",
		label: "a position",
	},
	{ route: "/app/chaal/analysis", as: "viewer", label: "viewer" },
	{ route: "/app/chaal/play" },
	{ route: "/app/chaal/play", as: "viewer", label: "viewer" },
	// Puzzles (Task 80): the daily one, training, the streak, a puzzle by id, and the viewer's progress.
	{ route: "/app/chaal/puzzles" },
	{ route: "/app/chaal/puzzles", path: "/app/chaal/puzzles?mode=train&theme=fork", label: "training" },
	{ route: "/app/chaal/puzzles", path: "/app/chaal/puzzles?mode=streak", label: "the streak" },
	{ route: "/app/chaal/puzzles", as: "viewer", label: "viewer" },
	{ route: "/app/chaal/puzzles/$id", path: "/app/chaal/puzzles/xSeW5", label: "the daily one by id" },
	{
		route: "/app/chaal/local/$id",
		path: "/app/chaal/local/00000000-0000-4000-8000-000000000000",
		label: "a game not in this browser",
	},
	// Players and games (Task 81): the leaderboards, a player (the recorded one), their games, a replay.
	{ route: "/app/chaal/players" },
	{ route: "/app/chaal/players", path: "/app/chaal/players?perf=rapid", label: "rapid" },
	{ route: "/app/chaal/players/$username", path: "/app/chaal/players/nihalsarin2004", label: "a player" },
	{
		route: "/app/chaal/players/$username",
		path: "/app/chaal/players/nihalsarin2004?tab=games",
		label: "their games",
	},
	{
		route: "/app/chaal/players/$username",
		path: "/app/chaal/players/nobody_here",
		status: 404,
		label: "no such player",
	},
	// A game on Lichess: its replay (Task 81), or said where the board would be (Lichess has no such game).
	{ route: "/app/chaal/game/$id", path: "/app/chaal/game/T8myeL3d", label: "a replay" },
	{ route: "/app/chaal/game/$id", path: "/app/chaal/game/abcdEFGH", label: "no such game" },
	// Watch (Task 82): the TV and a channel, live from the fake Lichess's feeds; a game being played
	// (the fake's own), followed; the broadcasts' lists, the recorded tournament, a board, an unknown one.
	{ route: "/app/chaal/watch", live: true },
	{ route: "/app/chaal/watch/$channel", path: "/app/chaal/watch/rapid", label: "a channel", live: true },
	{ route: "/app/chaal/watch/$channel", path: "/app/chaal/watch/horde", status: 404, label: "a variant's channel" },
	{ route: "/app/chaal/game/$id", path: "/app/chaal/game/e2eWatch", label: "a game being played", live: true },
	{ route: "/app/chaal/broadcasts" },
	{ route: "/app/chaal/broadcasts", path: "/app/chaal/broadcasts?view=official", label: "official" },
	{ route: "/app/chaal/broadcasts", path: "/app/chaal/broadcasts?q=spice", label: "a search" },
	{ route: "/app/chaal/broadcasts/$id", path: "/app/chaal/broadcasts/9NE16qcS", label: "a tournament" },
	{
		route: "/app/chaal/broadcasts/$id",
		path: "/app/chaal/broadcasts/9NE16qcS?round=9gsZmGXg&board=qA1AQnT5",
		label: "a board",
	},
	{
		route: "/app/chaal/broadcasts/$id",
		path: "/app/chaal/broadcasts/nOtThere",
		status: 404,
		label: "no such broadcast",
	},
	// Community (Task 83): the arenas (coming up, being played, finished) and one of each, the
	// recorded finished Swiss and one coming up (its team's list), the teams' lists, the recorded
	// team, the studies' lists, a study and a chapter, and unknown ones.
	{ route: "/app/chaal/tournaments" },
	{ route: "/app/chaal/tournaments", path: "/app/chaal/tournaments?view=started", label: "playing now" },
	{ route: "/app/chaal/tournaments", path: "/app/chaal/tournaments?view=finished", label: "finished" },
	{ route: "/app/chaal/tournaments/$id", path: "/app/chaal/tournaments/yc48o9PO", label: "an arena coming up" },
	{ route: "/app/chaal/tournaments/$id", path: "/app/chaal/tournaments/e2eArena", label: "an arena being played" },
	{ route: "/app/chaal/tournaments/$id", path: "/app/chaal/tournaments/aEMoQUDF", label: "a finished arena" },
	{
		route: "/app/chaal/tournaments/$id",
		path: "/app/chaal/tournaments/aEMoQUDF?page=2",
		label: "standings, page 2",
	},
	{ route: "/app/chaal/tournaments/$id", path: "/app/chaal/tournaments/DeKa4OGD?kind=swiss", label: "a Swiss" },
	{
		route: "/app/chaal/tournaments/$id",
		path: "/app/chaal/tournaments/ZvN9AlF4?kind=swiss",
		label: "a Swiss coming up",
	},
	{
		route: "/app/chaal/tournaments/$id",
		path: "/app/chaal/tournaments/nOtThere",
		status: 404,
		label: "no such tournament",
	},
	{ route: "/app/chaal/teams" },
	{ route: "/app/chaal/teams", path: "/app/chaal/teams?q=nepal", label: "a search" },
	{ route: "/app/chaal/teams", path: "/app/chaal/teams?view=mine", label: "mine, not connected" },
	{ route: "/app/chaal/teams/$id", path: "/app/chaal/teams/lichess-swiss", label: "a team" },
	{ route: "/app/chaal/teams/$id", path: "/app/chaal/teams/no-such-team", status: 404, label: "no such team" },
	{ route: "/app/chaal/studies" },
	{ route: "/app/chaal/studies", path: "/app/chaal/studies?view=mine", label: "mine, not connected" },
	{ route: "/app/chaal/studies/$id", path: "/app/chaal/studies/Zwqt6BdF", label: "a study" },
	{
		route: "/app/chaal/studies/$id",
		path: "/app/chaal/studies/Zwqt6BdF?chapter=OQbOOUdX",
		label: "a chapter",
	},
	{ route: "/app/chaal/studies/$id", path: "/app/chaal/studies/nOtThere", status: 404, label: "no such study" },
	{ route: "/app/chaal/settings", label: "signed out" },
	{ route: "/app/chaal/settings", as: "viewer", label: "viewer" },
	{ route: "/app/chaal/settings", path: "/app/chaal/settings?lichess=denied", label: "connect result" },
	{ route: "/app/chaal/sign-in" },
	{ route: "/app/chaal/sign-up" },
	{ route: "/app/chaal/$", path: "/app/chaal/no/such/page", status: 404, label: "unknown page" },
	// chaal:end
	// kharcha:start
	// Kharcha (decisions 0277 and 0282): the landing and its sign-in pages for visitors; Home as a demo account (onboarded,
	// with a shared group) and as an account new to Kharcha, whose first visit opens onboarding; the account page.
	{ route: "/app/kharcha" },
	{ route: "/app/kharcha/sign-in" },
	{ route: "/app/kharcha/sign-up" },
	{ route: "/app/kharcha/home", as: "kharcha" },
	{ route: "/app/kharcha/home", as: "member", label: "first visit" },
	{ route: "/app/kharcha/account", as: "kharcha" },
	// Task 89: Spend, an expense's page, and the four Settings tabs.
	{ route: "/app/kharcha/spend", as: "kharcha" },
	{ route: "/app/kharcha/e/$expenseId", as: "kharcha", params: { from: "kharcha-expense-id" } },
	{ route: "/app/kharcha/settings/$tab", as: "kharcha", path: "/app/kharcha/settings/profile", label: "profile" },
	{
		route: "/app/kharcha/settings/$tab",
		as: "kharcha",
		path: "/app/kharcha/settings/notifications",
		label: "notifications",
	},
	{ route: "/app/kharcha/settings/$tab", as: "kharcha", path: "/app/kharcha/settings/categories", label: "categories" },
	{ route: "/app/kharcha/settings/$tab", as: "kharcha", path: "/app/kharcha/settings/tags", label: "tags" },
	{ route: "/app/kharcha/settings/$tab", as: "kharcha", path: "/app/kharcha/settings/methods", label: "methods" },
	{ route: "/app/kharcha/settings/$tab", as: "kharcha", path: "/app/kharcha/settings/rules", label: "rules" },
	{ route: "/app/kharcha/people", as: "kharcha" },
	{ route: "/app/kharcha/g/$groupId", as: "kharcha", params: { from: "kharcha-thread" } },
	{
		route: "/app/kharcha/g/$groupId",
		as: "kharcha",
		params: { from: "kharcha-thread", tab: "balances" },
		label: "balances",
	},
	{
		route: "/app/kharcha/g/$groupId",
		as: "kharcha",
		params: { from: "kharcha-thread", tab: "totals" },
		label: "totals",
	},
	{
		route: "/app/kharcha/g/$groupId",
		as: "kharcha",
		params: { from: "kharcha-thread", tab: "settings" },
		label: "settings",
	},
	{ route: "/app/kharcha/f/$personId", as: "kharcha", params: { from: "kharcha-thread" } },
	{ route: "/app/kharcha/join/$token", params: { from: "kharcha-invite" } },
	{
		route: "/app/kharcha/join/$token",
		as: "member",
		params: { from: "kharcha-invite" },
		label: "signed in",
	},
	// Task 93: Spend's search with chips (one term not understood), its table and chart, the import.
	{
		route: "/app/kharcha/spend",
		as: "kharcha",
		path: "/app/kharcha/spend?q=date%3Athis-year%20amount%3Eabc%20-type%3Arefund",
		label: "search",
	},
	{ route: "/app/kharcha/spend", as: "kharcha", path: "/app/kharcha/spend?view=table", label: "table" },
	{
		route: "/app/kharcha/spend",
		as: "kharcha",
		path: "/app/kharcha/spend?view=chart&groupBy=month&chart=line",
		label: "chart",
	},
	{ route: "/app/kharcha/spend", as: "kharcha", path: "/app/kharcha/spend?view=chart&chart=donut", label: "donut" },
	{ route: "/app/kharcha/import", as: "kharcha" },
	// Task 94: Insights' four tabs, and Settings → Recurring.
	{ route: "/app/kharcha/insights/$tab", as: "kharcha", path: "/app/kharcha/insights/overview", label: "overview" },
	{ route: "/app/kharcha/insights/$tab", as: "kharcha", path: "/app/kharcha/insights/budgets", label: "budgets" },
	{ route: "/app/kharcha/insights/$tab", as: "kharcha", path: "/app/kharcha/insights/trends", label: "trends" },
	{ route: "/app/kharcha/insights/$tab", as: "kharcha", path: "/app/kharcha/insights/statement", label: "statement" },
	{ route: "/app/kharcha/settings/$tab", as: "kharcha", path: "/app/kharcha/settings/recurring", label: "recurring" },
	// Task 96: the admin's overview, settings and senders.
	{ route: "/admin/kharcha", as: "admin" },
	{ route: "/admin/kharcha/settings", as: "admin" },
	{ route: "/admin/kharcha/senders", as: "admin" },
	// kharcha:end
	// @new-feature:reviewed-pages
	// Errors
	{ route: "(not found)", path: "/no-such-page", status: 404 },
];

/** Routes the review skips, each with the reason. */
export const NOT_REVIEWED: Readonly<Record<string, string>> = {
	"/robots.txt": "not a page (text)",
	"/sitemap.xml": "not a page (XML); the review reads it to find $slug URLs",
	"/indexnow.txt": "not a page (IndexNow's key file; checked by tests/server/indexnow.test.ts)",
	"/feed.xml": "not a page (the journal's Atom feed; checked by tests/server/portfolio-feed.test.ts)", // @portfolio
	"/api/auth/$": "Better Auth's HTTP API",
	"/api/health": "JSON for uptime monitors (checked by e2e/flows/health.spec.ts)",
	"/api/account/export": "a JSON download (checked by e2e/flows/account.spec.ts)",
	"/api/csp-report": "POST endpoint for CSP reports (checked by e2e/flows/frontend.spec.ts)",
	"/api/client-errors":
		"POST endpoint for the browser's errors when Sentry is off (checked by tests/server/routes.test.ts)",
	"/l/$slug": "a redirect, or the 404 (checked by e2e/flows/apps.spec.ts)", // @apps
	"/app/taskline/$ws": "a redirect to the workspace's projects (checked by e2e/flows/taskline.spec.ts)", // @taskline
	"/app/marquee/surprise": "a redirect to a random title (checked by e2e/flows/marquee.spec.ts)", // @marquee
	"/app/taskline/$ws/p/$key/settings": "a redirect to the settings' first section", // @taskline
	"/api/portfolio/ask": "POST endpoint streaming the chat's answer (checked by tests/server/portfolio-ask.test.ts)", // @portfolio
	// @new-feature:not-reviewed
};

/** A reviewed page's name in the tests: its route, who visits it and its label. */
export const pageName = (page: ReviewedPage) =>
	[page.route, page.as && `as ${page.as}`, page.label].filter(Boolean).join(" ");

/**
 * Pages whose first load calls a server function, by `pageName`, each with why (decision 0306).
 * Every other page asks for nothing after the server's HTML: the review fails on any call. A layer
 * task that fixes a page takes it off; `tests/unit/pages-review.test.ts` refuses a name that is no page.
 */
export const FIRST_LOAD_ASKS: Readonly<Record<string, string>> = {
	// marquee:start
	"/app/marquee/party/$code as viewer viewer":
		"joining a watch party is a write the page makes when it opens, then its presence pulse (live)",
	// A player starts as the page opens; its playback's row is written as it first moves or fails (0236, 0332).
	"/app/marquee/watch/$type/$id movie":
		"the playback records its start or its failure (recordMarqueePlay), a write of the player's measurements, not a read",
	"/app/marquee/watch/$type/$id series":
		"the playback records its start or its failure (recordMarqueePlay), a write of the player's measurements, not a read",
	// marquee:end
};

/**
 * Pages whose server render may send more database queries than the review's MAX_PAGE_QUERIES
 * (Task 124), by the start of their names (the longest that matches wins), each with what it
 * reads. Each budget is about a quarter over the most measured on the harness's seeds, so a list
 * that starts reading row by row fails; the counts are in decision 0353.
 */
export const QUERY_BUDGETS: Readonly<Record<string, { budget: number; reason: string }>> = {
	// taskline:start
	"/admin/taskline": { budget: 25, reason: "the team's members, projects and activity (18)" },
	"/app/taskline": {
		budget: 30,
		reason: "the shell's workspace, nav, unread count and the page's own lists (17 to 22)",
	},
	"/app/taskline/$ws/p/": {
		budget: 42,
		reason: "the shell, the project's frame (members, views, fields, rev) and its view's tasks (21 to 33)",
	},
	"/app/taskline/$ws/t/": {
		budget: 35,
		reason: "the shell, the task, its comments, activity, time and fields (28)",
	},
	// taskline:end
	// kharcha:start
	"/app/kharcha": { budget: 35, reason: "the shell's person, people and rev, and the page's own reads (16 to 26)" },
	"/app/kharcha/e/": { budget: 40, reason: "the expense, its parts, receipts, comments and history (31)" },
	"/app/kharcha/spend": {
		budget: 50,
		reason: "the shell, the page of Spend and its totals, chips and duplicates (36 to 39)",
	},
	"/app/kharcha/f/": {
		budget: 52,
		reason: "a friend's thread: expenses, payments, comments, history, balances per group (42)",
	},
	"/app/kharcha/g/": {
		budget: 60,
		reason: "a group's thread: expenses, payments, comments, history, members, settlements (39 to 48)",
	},
	// kharcha:end
	// marquee:start
	"/app/marquee/": {
		budget: 40,
		reason: "the frame's saved keys, profiles, bell and the page's own library rows (27 to 31)",
	},
	// marquee:end
};

/** The query budget of the page named `name`: its longest QUERY_BUDGETS prefix, or undefined for the default. */
export const queryBudget = (name: string): number | undefined => {
	const key = Object.keys(QUERY_BUDGETS)
		.filter((prefix) => name.startsWith(prefix))
		.sort((a, b) => b.length - a.length)[0];
	return key === undefined ? undefined : QUERY_BUDGETS[key]?.budget;
};

/**
 * Pages whose server HTML holds a placeholder the browser fills, by `pageName`, each with why
 * (decision 0306). Every other page's HTML holds its content: `e2e/flows/no-js.spec.ts` fails on a
 * skeleton. Same rules as `FIRST_LOAD_ASKS`.
 */
export const SERVER_HTML_PLACEHOLDERS: Readonly<Record<string, string>> = {
	// apps:start
	"/apps/notes as member notes": "the notes are a TanStack DB collection that syncs in the browser (0189; Task 111)",
	"/apps/habits as member habits": "the habits are a TanStack DB collection that syncs in the browser (0189; Task 111)",
	// apps:end
	// chaal:start
	"/app/chaal/play": "a visitor's games played here live in the browser's storage: the server cannot know them",
	"/app/chaal/local/$id a game not in this browser":
		"a local game lives in the browser's storage: the server cannot know it",
	// chaal:end
};

/** `/ne` prefix for Nepali (English is unprefixed). */
export const localizedPath = (path: string, locale: "en" | "ne") =>
	locale === "en" ? path : path === "/" ? "/ne" : `/ne${path}`;

/** A RegExp matching the route's concrete paths (each `$param` is one segment). */
export const routePattern = (route: string) =>
	new RegExp(`^${route.replace(/[.*+?^{}()|[\]\\]/g, "\\$&").replace(/\$[a-zA-Z]+/g, "[^/]+")}$`);
