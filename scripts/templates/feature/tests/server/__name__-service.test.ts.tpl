import { asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Actor } from "@/features/rbac/types";
import type { __Pascal__Input } from "@/features/__name__/schema";
import { __camel__List } from "@/features/__name__/search";
import { isStaleError } from "@/lib/concurrency";
import { isAppError } from "@/lib/errors";
import * as schema from "@/server/db/schema";
import * as __camel__ from "@/server/__name__/service";
import { createTestDb } from "../utils/test-db";

/**
 * __Title__'s server functions' work (src/server/__name__/service.ts) against
 * a real Postgres (PGlite): create, list with search and sort, edit with the version
 * check, delete, the engine's repeats, and an audit row for each change.
 */
let testDb: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
	testDb = await createTestDb();
}, 60_000);
afterAll(() => testDb.close());
beforeEach(async () => {
	await testDb.reset();
});

/** Who acts in the calls below: the test database's admin (createTestDb's default id). */
const ADMIN: Actor = { id: "admin-1", isAdmin: true, permissions: [] };
/** A call's services (src/server/services.ts). */
const services = (actor: Actor = ADMIN) => ({ db: testDb.db, actor, imageStore: null });

const input = (overrides: Partial<__Pascal__Input> = {}): __Pascal__Input => ({
	title: {{#localized}}{ en: "Momo Kitchen", ne: "" }{{/localized}}{{^localized}}"Momo Kitchen"{{/localized}},
{{#public}}
	slug: "momo-kitchen",
{{/public}}
	summary: {{#localized}}{ en: "", ne: "" }{{/localized}}{{^localized}}""{{/localized}},
{{#public}}
	published: false,
{{/public}}
	...overrides,
});
{{#localized}}
const text = (en: string) => ({ en, ne: "" });
const titleOf = (item: { title: { en: string } }) => item.title.en;
{{/localized}}
{{^localized}}
const text = (en: string) => en;
const titleOf = (item: { title: string }) => item.title;
{{/localized}}
/** An item called `title`{{#public}} (its slug made from it){{/public}}, with `summary`. */
const create = (title: string, summary = "", overrides: Partial<__Pascal__Input> = {}) =>
	__camel__.create(
		services(),
		input({ title: text(title), {{#public}}slug: title.toLowerCase().replaceAll(" ", "-"), {{/public}}summary: text(summary), ...overrides }),
	);
const list = (q = "") => __camel__.list(services(), { ...__camel__List.defaults, q, pageSize: 20 });
const auditOf = (id: string) =>
	testDb.db
		.select()
		.from(schema.auditEvent)
		.where(eq(schema.auditEvent.targetId, id))
		.orderBy(asc(schema.auditEvent.createdAt));

describe("__Title__", () => {
	it("creates items and lists them, newest change first, searchable by title and summary", async () => {
		await create("Alpha", "first");
		await create("Beta", "second");
		expect((await list()).items.map(titleOf)).toEqual(["Beta", "Alpha"]);
		expect((await list("seco")).items.map(titleOf)).toEqual(["Beta"]);
		expect((await list()).total).toBe(2);
	});

	it("saves an edit made from the current version, refuses a stale one, and audits each change", async () => {
		const item = await create("Alpha");
		const saved = await __camel__.update(services(), {
			...input({ title: text("Alpha 2") }),
			id: item.id,
			updatedAt: item.updatedAt,
		});
		expect(titleOf(saved)).toBe("Alpha 2");
		const stale = await __camel__
			.update(services(), { ...input({ title: text("Lost") }), id: item.id, updatedAt: item.updatedAt })
			.catch((error: unknown) => error);
		expect(isStaleError(stale)).toBe(true);
		expect(titleOf(await __camel__.get(services(), item.id))).toBe("Alpha 2");
		expect((await auditOf(item.id)).map((entry) => entry.action)).toEqual(["__name__.create", "__name__.update"]);
	});

	it("deletes items with one audit row each, and a missing item is NOT_FOUND", async () => {
		const item = await create("Alpha");
		expect(await __camel__.remove(services(), [item.id])).toEqual({ deleted: 1 });
		expect((await auditOf(item.id)).at(-1)).toMatchObject({ action: "__name__.delete", targetType: "__name__" });
		const missing = await __camel__.get(services(), item.id).catch((error: unknown) => error);
		expect(isAppError(missing) && missing.code).toBe("NOT_FOUND");
	});
{{#public}}

	it("a taken slug is a CONFLICT on the slug field", async () => {
		await create("Alpha");
		const taken = await create("Other", "", { slug: "alpha" }).catch((error: unknown) => error);
		expect(isAppError(taken) && taken.fieldErrors?.slug).toBeTruthy();
		expect(await __camel__.isSlugFree(services(), { slug: "alpha" })).toBe(false);
	});

	it("public reads see only published items", async () => {
		await create("Draft");
		await create("Shown", "", { published: true });
		const published = await __camel__.listPublished(services(), { q: "", sort: "-updated", page: 1, pageSize: 10 });
		expect(published.items.map(titleOf)).toEqual(["Shown"]);
		const draft = await __camel__.getPublished(services(), "draft").catch((error: unknown) => error);
		expect(isAppError(draft) && draft.code).toBe("NOT_FOUND");
		expect((await __camel__.sitemapEntries(services())).map((entry) => entry.path)).toEqual([
			"/__name__",
			"/__name__/shown",
		]);
	});
{{/public}}
});

/** The engine's repeats (decision 0304): a write sent again after its answer was lost changes nothing more. */
describe("repeats", () => {
	const CLIENT_ID = "019a8f3c-2b1e-7a4d-9c3e-5f6a7b8c9d0e";

	it("a create sent again with its client id returns the same item, recorded once", async () => {
		const first = await __camel__.create(services(), { ...input(), id: CLIENT_ID });
		const again = await __camel__.create(services(), { ...input(), id: CLIENT_ID });
		expect(first.id).toBe(CLIENT_ID);
		expect(again).toEqual(first);
		expect(await testDb.db.select().from(schema.__camel__).where(eq(schema.__camel__.id, CLIENT_ID))).toHaveLength(1);
		const audit = await testDb.db.select().from(schema.auditEvent).where(eq(schema.auditEvent.targetId, CLIENT_ID));
		expect(audit.map((row) => row.action)).toEqual(["__name__.create"]);
	});

	it("an id another creator's item has is a CONFLICT", async () => {
		await testDb.db.insert(schema.__camel__).values({ id: CLIENT_ID, {{#public}}slug: "theirs", {{/public}}title: {{#localized}}{ en: "Theirs", ne: "" }{{/localized}}{{^localized}}"Theirs"{{/localized}}, createdBy: null });
		await expect(__camel__.create(services(), { ...input(), id: CLIENT_ID })).rejects.toMatchObject({
			code: "CONFLICT",
		});
	});

	it("an edit sent again after it landed returns the item instead of a stale conflict", async () => {
		const created = await __camel__.create(services(), input());
		const edit = { ...input({ title: text("Renamed") }), id: created.id, updatedAt: created.updatedAt };
		const first = await __camel__.update(services(), edit);
		const again = await __camel__.update(services(), edit);
		expect(again).toMatchObject({ title: text("Renamed"), updatedAt: first.updatedAt });
		const audit = await testDb.db.select().from(schema.auditEvent).where(eq(schema.auditEvent.targetId, created.id));
		expect(audit.map((row) => row.action)).toEqual(["__name__.create", "__name__.update"]);
		// The same old version with other values is still someone else's change: stale.
		const stale = await __camel__
			.update(services(), { ...edit, title: text("Other") })
			.catch((caught: unknown) => caught);
		expect(isStaleError(stale)).toBe(true);
	});
});

/** The own-records scope (decision 0444): with only the `-own` permissions, a user changes what they created. */
describe("own items", () => {
	const OWNER: Actor = {
		id: "sita",
		isAdmin: false,
		permissions: ["__name__:read", "__name__:create", "__name__:update-own", "__name__:delete-own"],
	};

	it("edits and deletes only the actor's own items, and each row says so", async () => {
		await testDb.db.insert(schema.user).values({ id: OWNER.id, name: "Sita", email: "sita@example.com" });
		const mine = await __camel__.create(services(OWNER), input({{#public}}{ slug: "mine" }{{/public}}));
		const theirs = await create("Theirs");
		const rows = (await __camel__.list(services(OWNER), { ...__camel__List.defaults, pageSize: 20 })).items;
		expect(rows.map((row) => [row.id, row.canEdit, row.canDelete])).toEqual(
			expect.arrayContaining([
				[mine.id, true, true],
				[theirs.id, false, false],
			]),
		);
		const edit = (item: { id: string; updatedAt: string }) =>
			__camel__.update(services(OWNER), { ...input({{#public}}{ slug: "mine" }{{/public}}), id: item.id, updatedAt: item.updatedAt });
		expect(await edit(mine)).toMatchObject({ canEdit: true });
		await expect(edit(theirs)).rejects.toMatchObject({ code: "FORBIDDEN" });
		await expect(__camel__.remove(services(OWNER), [mine.id, theirs.id])).rejects.toMatchObject({ code: "FORBIDDEN" });
		expect(await __camel__.remove(services(OWNER), [mine.id])).toEqual({ deleted: 1 });
	});
});
