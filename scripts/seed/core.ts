/**
 * The core's seeds (decision 0303): `admin`, the first admin account, and `demo`, custom roles,
 * users who hold them and Test CRUD items to page through. `demo --volume` fills the core's big
 * lists (users, Test CRUD, the media library, the audit log) for `pnpm db:explain`.
 * Tested on PGlite (tests/server/seed-demo.test.ts, tests/server/seeds.test.ts).
 *
 * Run by Node directly (type stripping), so it imports only relative `.ts` files
 * that themselves have no imports at run time.
 */
import { isPermission } from "../../src/features/rbac/lib/permissions.ts";
import {
	deleteAccounts,
	ensureAccount,
	firstId,
	type Seed,
	type SeedQuery,
	sqlStableId,
	stableId,
	VOLUME_DOMAIN,
} from "./kit.ts";

/**
 * The default roles (decision 0443), which migration 0075_core_default_roles creates with these
 * permissions (tests/server/rbac-default-roles.test.ts holds the two together). The demo seed makes
 * one again only if an admin deleted it, and its users hold them.
 */
export const DEFAULT_ROLES: ReadonlyArray<{ key: string; name: string; description: string; permissions: string[] }> = [
	{
		key: "editor",
		name: "Editor",
		description: "Writes and publishes content.",
		permissions: [
			"test-crud:read",
			"test-crud:create",
			"test-crud:update",
			"test-crud:publish",
			"attachments:upload",
			"portfolio:read", // @portfolio
			"portfolio:create", // @portfolio
			"portfolio:update", // @portfolio
			"portfolio:delete", // @portfolio
			"portfolio:publish", // @portfolio
			"media:read", // @portfolio
			"media:upload", // @portfolio
			"media:update", // @portfolio
			"media:delete", // @portfolio
		],
	},
	{
		key: "viewer",
		name: "Viewer",
		description: "Sees the admin area without changing anything.",
		permissions: [
			"test-crud:read",
			"users:read",
			"roles:read",
			"portfolio:read", // @portfolio
			"media:read", // @portfolio
		],
	},
	{
		key: "moderator",
		name: "Moderator",
		description: "Answers the inbox and acts on what visitors share or report.",
		permissions: [
			"messages:read", // @portfolio
			"messages:archive", // @portfolio
			"messages:delete", // @portfolio
			"links:moderate", // @apps
			"marquee:read", // @marquee
			"marquee:moderate", // @marquee
			"chaal:read", // @chaal
			"chaal:moderate", // @chaal
		],
	},
];

/** The demo accounts the core seed creates, each with a role (or none). */
export const DEMO_USERS: ReadonlyArray<{ email: string; name: string; role: string | null }> = [
	{ email: "editor@example.com", name: "Demo Editor", role: "editor" },
	{ email: "viewer@example.com", name: "Demo Viewer", role: "viewer" },
	// No role: can sign in, but /admin shows the forbidden page.
	{ email: "member@example.com", name: "Demo Member", role: null },
];

/** How many Test CRUD items the core seed writes. */
export const DEMO_ITEM_COUNT = 30;

const TAGS = ["food", "nepal", "travel", "craft", "music", "tea"];
const TITLES = [
	"Momo masterclass",
	"Thangka painting",
	"Himalayan tea tasting",
	"Pottery in Bhaktapur",
	"Dal bhat for beginners",
	"Madal rhythms",
	"Prayer flag printing",
	"Sel roti morning",
	"Lokta paper making",
	"Newari feast",
];

const itemTitle = (index: number) => `${TITLES[index % TITLES.length]} ${Math.floor(index / TITLES.length) + 1}`;
const slugOf = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const DEMO_SLUGS = Array.from({ length: DEMO_ITEM_COUNT }, (_, index) => slugOf(itemTitle(index)));

/**
 * Writes the demo users (sharing `passwordHash`, a Better Auth hash) with their roles, and
 * Test CRUD items. A default role an admin deleted is made again with its permissions; one that
 * is there keeps what the admin gave it. Returns how many items were new.
 */
export async function seedDemo(
	query: SeedQuery,
	{ passwordHash, now = new Date() }: { passwordHash: string; now?: Date },
): Promise<{ created: number }> {
	for (const role of DEFAULT_ROLES) {
		const unknown = role.permissions.filter((permission) => !isPermission(permission));
		if (unknown.length) throw new Error(`role ${role.key} has unknown permissions: ${unknown.join(", ")}`);
	}

	const roleIds = new Map<string, string>();
	for (const role of DEFAULT_ROLES) {
		const { rows: made } = await query(
			`insert into "role" ("id", "key", "name", "description") values ($1, $2, $3, $4)
			 on conflict do nothing returning "id"`,
			[stableId("role", role.key), role.key, role.name, role.description],
		);
		const { rows } = made.length
			? { rows: made }
			: await query(
					`select "id" from "role" where "key" = $1 or lower("name") = lower($2) order by "key" = $1 desc limit 1`,
					[role.key, role.name],
				);
		const roleId = firstId(rows, `role ${role.key}`);
		roleIds.set(role.key, roleId);
		if (!made.length) continue;
		for (const permission of role.permissions) {
			await query(`insert into "role_permission" ("role_id", "permission") values ($1, $2) on conflict do nothing`, [
				roleId,
				permission,
			]);
		}
	}

	let authorId: string | null = null;
	for (const demo of DEMO_USERS) {
		const { id } = await ensureAccount(query, { email: demo.email, name: demo.name, passwordHash });
		authorId ??= id;
		if (demo.role) {
			await query(`insert into "user_role" ("user_id", "role_id") values ($1, $2) on conflict do nothing`, [
				id,
				roleIds.get(demo.role),
			]);
		}
	}

	let created = 0;
	for (const [index, slug] of DEMO_SLUGS.entries()) {
		const title = itemTitle(index);
		// Two in three published, newest first; the rest drafts.
		const published = index % 3 !== 0;
		const result = await query(
			`insert into "test_crud" ("id", "slug", "title", "summary", "body", "status", "price", "tags", "published_at", "created_by")
			 values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) on conflict ("slug") do nothing`,
			[
				stableId("test-crud", slug),
				slug,
				title,
				`Demo item ${index + 1}: a short summary for the list and the public card.`,
				`<p>Demo content for <strong>${title}</strong>.</p>`,
				published ? "published" : "draft",
				500 + index * 125,
				[TAGS[index % TAGS.length], TAGS[(index + 2) % TAGS.length]],
				published ? new Date(now.getTime() - index * 86_400_000) : null,
				authorId,
			],
		);
		created += result.rowCount ?? 0;
	}
	return { created };
}

/** The volume's marker in the audit log (its `request_id`), so `reset` finds the rows. */
const VOLUME_REQUEST = "seed:volume";

/**
 * The core's big lists, `size` rows each, made in bulk by `generate_series` with stable ids:
 * users, Test CRUD items, the media library and the audit log. Running it again adds nothing.
 */
async function coreVolume(query: SeedQuery, size: number): Promise<string> {
	const users = await query(
		`insert into "user" ("id", "name", "email", "email_verified", "role", "created_at", "updated_at")
		 select 'volume-user-' || g, 'Volume user ' || g, 'user-' || g || '@${VOLUME_DOMAIN}', g % 4 <> 0,
			case when g % 50 = 0 then 'admin' else 'user' end,
			now() - (g || ' minutes')::interval, now() - (g || ' minutes')::interval
		 from generate_series(1, $1::int) g
		 on conflict do nothing`,
		[size],
	);
	const items = await query(
		`insert into "test_crud" ("id", "slug", "title", "summary", "body", "status", "price", "tags", "published_at",
			"created_at", "updated_at")
		 select ${sqlStableId("'volume-item-' || g")}, 'volume-' || g,
			(array[${TITLES.map((title) => `'${title.replaceAll("'", "''")}'`).join(", ")}])[1 + g % ${TITLES.length}] || ' ' || g,
			'Volume item ' || g || ': a summary long enough to look like one.', '<p>Volume item ' || g || '.</p>',
			(case when g % 4 in (1, 2) then 'published' else 'draft' end)::test_crud_status,
			(g % 1000) * 25,
			array[(array[${TAGS.map((tag) => `'${tag}'`).join(", ")}])[1 + g % ${TAGS.length}]],
			case when g % 4 in (1, 2) then now() - (g || ' hours')::interval end,
			now() - (g || ' hours')::interval, now() - (g || ' minutes')::interval
		 from generate_series(1, $1::int) g
		 on conflict do nothing`,
		[size],
	);
	const media = await query(
		`insert into "attachment" ("id", "public_id", "version", "resource_type", "format", "bytes", "width", "height",
			"alt", "entity_type", "created_at")
		 select ${sqlStableId("'volume-media-' || g")}, 'volume/media-' || g, 1, 'image',
			case when g % 10 = 0 then 'pdf' else 'jpg' end, 50000 + g, 1600, 1000,
			jsonb_build_object('en', 'Volume image ' || g, 'ne', 'भोल्युम तस्बिर ' || g), 'media',
			now() - (g || ' minutes')::interval
		 from generate_series(1, $1::int) g
		 on conflict do nothing`,
		[size],
	);
	const audit = await query(
		`insert into "audit_event" ("id", "actor_id", "actor_label", "action", "target_type", "target_id", "target_label",
			"request_id", "created_at")
		 select ${sqlStableId("'volume-audit-' || g")}, 'volume-user-' || (1 + g % greatest($1::int / 10, 1)),
			'user-' || (1 + g % greatest($1::int / 10, 1)) || '@${VOLUME_DOMAIN}',
			(array['test-crud.create', 'test-crud.update', 'test-crud.delete', 'user.update', 'role.update'])[1 + g % 5],
			(array['test-crud', 'test-crud', 'test-crud', 'user', 'role'])[1 + g % 5], 'volume-target-' || g,
			'Volume target ' || g, '${VOLUME_REQUEST}', now() - (g || ' minutes')::interval
		 from generate_series(1, $1::int) g
		 on conflict do nothing`,
		[size],
	);
	return `${users.rowCount ?? 0} users, ${items.rowCount ?? 0} items, ${media.rowCount ?? 0} media, ${audit.rowCount ?? 0} audit events`;
}

/** The first admin: `pnpm db:seed admin --email … --password … --name …`. The one seed meant for production. */
export const adminSeed: Seed = {
	name: "admin",
	about: "the first admin account (--email, --name, --password); the one seed meant for production",
	needsPassword: true,
	productionSafe: true,
	run: async ({ query, passwordHash, admin }) => {
		if (!admin) throw new Error("the admin seed needs --email and --name");
		const { id, created } = await ensureAccount(query, { ...admin, passwordHash, role: "admin" });
		if (!created) {
			// An existing account becomes an admin; its password is its own.
			await query(`update "user" set "role" = 'admin' where "id" = $1`, [id]);
			return `${admin.email} exists; made an admin`;
		}
		return `${admin.email} created as an admin`;
	},
};

/** Users who hold the default roles and Test CRUD items; `--volume` fills the core's big lists. */
export const coreSeed: Seed = {
	name: "demo",
	about:
		"three users (editor@, viewer@, member@example.com) holding the default roles editor and viewer or none, 30 Test CRUD items",
	needsPassword: true,
	run: async ({ query, passwordHash }) => {
		const { created } = await seedDemo(query, { passwordHash });
		return `roles ${DEFAULT_ROLES.map((role) => role.key).join(", ")}; users ${DEMO_USERS.map((user) => user.email).join(", ")}; ${created} new Test CRUD items`;
	},
	reset: async (query) => {
		// By the ids the seed gave: an owner's item titled "Volume knob" (slug volume-knob) stays.
		await query(
			`delete from "test_crud" where "id" = any($1::uuid[])
			 or ("slug" ~ '^volume-[0-9]+$' and "id" = ${sqlStableId(`'volume-item-' || substr("slug", 8)`)})`,
			[DEMO_SLUGS.map((slug) => stableId("test-crud", slug))],
		);
		await query(`delete from "audit_event" where "request_id" = $1`, [VOLUME_REQUEST]);
		await query(`delete from "attachment" where "public_id" like 'volume/%'`);
		await deleteAccounts(
			query,
			DEMO_USERS.map((user) => user.email),
		);
		await query(`delete from "user" where "email" like $1`, [`%@${VOLUME_DOMAIN}`]);
		// The default roles stay: the migration made them, not the seed (decision 0443).
	},
	volume: coreVolume,
};
