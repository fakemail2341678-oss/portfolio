import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrationsUntil } from "../../scripts/lib/migrations";
import { createEmptyDb } from "../utils/test-db";
import type { TestClient } from "../utils/test-postgres";

/**
 * Parda renamed Marquee (decision 0345): a database as it was before `0066_marquee_rename`, with
 * a role's grants, audit rows, a source on the placeholder's routes and the portfolio's case study
 * under the old name, then every migration.
 */
const MIGRATION = "0066_marquee_rename";
let database: Awaited<ReturnType<typeof createEmptyDb>>;
let client: TestClient;
let copy: ReturnType<typeof migrationsUntil>;

const rows = async <T>(sql: string) => (await client.query<T>(sql)).rows;

beforeAll(async () => {
	copy = migrationsUntil(MIGRATION);
	database = await createEmptyDb();
	client = database.client;
	await database.migrate(copy.folder);
	await client.exec(`
		insert into role (id, key, name) values ('aaaaaaaa-0000-4000-8000-000000000001', 'curator', 'Curator');
		insert into role_permission (role_id, permission) values
			('aaaaaaaa-0000-4000-8000-000000000001', 'parda:read'),
			('aaaaaaaa-0000-4000-8000-000000000001', 'parda:curate'),
			('aaaaaaaa-0000-4000-8000-000000000001', 'chaal:read');
		insert into audit_event (action, target_type, target_id) values
			('parda.source.create', 'parda-source', 's1'),
			('chaal.settings.update', 'chaal-settings', 'c1');
		update pd_source set adapter = 'parda', movie_template = '/parda/api/1/movie/{id}', tv_template = '/parda/api/1/tv/{id}/{season}/{episode}'
			where position = (select min(position) from pd_source);
		insert into portfolio_project (slug, title, client, year, role, duration, summary, glyph, blocks, links) values
			('parda', 'Parda', '{"en":"Parda","ne":"पर्दा"}', 2026, '{"en":"All","ne":"सबै"}', '{"en":"A month","ne":"एक महिना"}',
			 '{"en":"Parda streams.","ne":"पर्दा स्ट्रिम गर्छ।"}', 'P',
			 '[{"type":"screens","items":[{"screen":"parda-home"}]}]', '[{"label":{"en":"Open Parda","ne":"पर्दा खोल्नुहोस्"},"href":"/app/parda"}]');
	`);
	await database.migrate("./drizzle");
	// Two full migration runs on PGlite; under v8 coverage they pass the 10 s hook default.
}, 30_000);

afterAll(async () => {
	await database.close();
	copy.remove();
});

describe("0066_marquee_rename", () => {
	it("moves a role's grants to the new name and leaves the others", async () => {
		// The curator's grants only: 0075_core_default_roles adds the default roles' own.
		const grants = await rows<{ permission: string }>(
			"select permission from role_permission where role_id = 'aaaaaaaa-0000-4000-8000-000000000001' order by permission",
		);
		expect(grants.map((row) => row.permission)).toEqual(["chaal:read", "marquee:curate", "marquee:read"]);
	});

	it("renames the audit log's actions and targets", async () => {
		const events = await rows<{ action: string; target_type: string }>(
			"select action, target_type from audit_event order by action",
		);
		expect(events).toEqual([
			{ action: "chaal.settings.update", target_type: "chaal-settings" },
			{ action: "marquee.source.create", target_type: "marquee-source" },
		]);
	});

	it("moves the sources onto the new adapter and routes", async () => {
		const sources = await rows<{ adapter: string; movie_template: string; tv_template: string }>(
			"select adapter, movie_template, tv_template from pd_source",
		);
		expect(sources.length).toBeGreaterThan(0);
		for (const source of sources) {
			expect(source.adapter).not.toBe("parda");
			expect(`${source.movie_template} ${source.tv_template}`).not.toContain("/parda/");
		}
		expect(sources.some((source) => source.movie_template === "/marquee/api/1/movie/{id}")).toBe(true);
	});

	// portfolio:start
	it("renames the case study, its screens, links and text", async () => {
		const [project] = await rows<Record<string, unknown>>(
			"select slug, title, glyph, client, summary, blocks, links from portfolio_project",
		);
		expect(project).toMatchObject({
			slug: "marquee",
			title: "Marquee",
			glyph: "M",
			client: { en: "Marquee", ne: "मार्की" },
			summary: { en: "Marquee streams.", ne: "मार्की स्ट्रिम गर्छ।" },
			blocks: [{ type: "screens", items: [{ screen: "marquee-home" }] }],
			links: [{ label: { en: "Open Marquee", ne: "मार्की खोल्नुहोस्" }, href: "/app/marquee" }],
		});
	});
	// portfolio:end
});
