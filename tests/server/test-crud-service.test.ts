import { asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/features/rbac/types";
import type { TestCrudInput } from "@/features/test-crud/schema";
import { isStaleError } from "@/lib/concurrency";
import { confirmUpload } from "@/server/attachments/service";
import * as schema from "@/server/db/schema";
import * as testCrud from "@/server/test-crud/service";
import { createFakeCloudinary } from "../utils/fake-cloudinary";
import { createTestDb } from "../utils/test-db";

// learn:start setup
/**
 * The Test CRUD server functions' work (src/server/test-crud/service.ts) against
 * a real Postgres (PGlite) and the real Cloudinary client over a fake API. Auth
 * is the middleware's job (auth-middleware.test.ts) and every function is checked
 * to use it (functions-guards.test.ts).
 */
const captureServerEvent = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("@/server/analytics/posthog", () => ({ captureServerEvent }));

let testDb: Awaited<ReturnType<typeof createTestDb>>;
let cloud: ReturnType<typeof createFakeCloudinary>;
beforeAll(async () => {
	testDb = await createTestDb();
}, 60_000);
afterAll(() => testDb.close());
beforeEach(async () => {
	await testDb.reset();
	cloud = createFakeCloudinary();
	captureServerEvent.mockClear();
});

/** Who acts in the calls below: the test database's admin (createTestDb's default id). */
const ADMIN: Actor = { id: "admin-1", isAdmin: true, permissions: [] };
/** A call's services (src/server/services.ts), with this test's fake Cloudinary. */
const services = (actor: Actor = ADMIN) => ({ db: testDb.db, actor, imageStore: cloud.store });
// learn:end setup

const input = (overrides: Partial<TestCrudInput> = {}): TestCrudInput => ({
	title: "Momo Kitchen",
	slug: "momo-kitchen",
	summary: "",
	body: "<p>Hi</p>",
	status: "draft",
	price: 100,
	phone: "",
	tags: [],
	images: [],
	...overrides,
});
/** The whole upload: sign, the browser's upload (fake), confirm. */
const upload = async () => {
	const ticket = cloud.store.signUpload("test-crud");
	cloud.put(ticket.publicId);
	const image = await confirmUpload(
		testDb.db,
		cloud.store,
		{ publicId: ticket.publicId, scope: "test-crud" },
		{ id: testDb.adminId, permissions: [] },
	);
	return { id: image.id, alt: { en: "", ne: "" }, publicId: ticket.publicId };
};
/** Someone who may write but not publish. */
const WRITER: Actor = {
	id: "admin-1",
	isAdmin: false,
	permissions: ["test-crud:read", "test-crud:create", "test-crud:update"],
};
const MISSING = "00000000-0000-4000-8000-000000000000";
/** Any version: the row doesn't exist, so it's never compared. */
const VERSION = "2026-01-01T00:00:00.000Z";

describe("the status in a save", () => {
	it("changes only with test-crud:publish, as the list's Publish (decision 0355)", async () => {
		const refused = { code: "FORBIDDEN" };
		await expect(testCrud.create(services(WRITER), input({ status: "published" }))).rejects.toMatchObject(refused);
		const draft = await testCrud.create(services(WRITER), input());
		const save = (actor: Actor, item: { id: string; updatedAt: string }, status: "draft" | "published") =>
			testCrud.update(services(actor), { ...input({ status }), id: item.id, updatedAt: item.updatedAt });
		await expect(save(WRITER, draft, "published")).rejects.toMatchObject(refused);
		expect((await testCrud.get(services(), draft.id)).status).toBe("draft");

		const published = await save(ADMIN, draft, "published");
		await expect(save(WRITER, published, "draft")).rejects.toMatchObject(refused);
		// A save that leaves the status alone is a writer's.
		const edited = await testCrud.update(services(WRITER), {
			...input({ status: "published", title: "Momo House" }),
			id: published.id,
			updatedAt: published.updatedAt,
		});
		expect(edited).toMatchObject({ title: "Momo House", status: "published" });
	});
});

// learn:start test
describe("create", () => {
	it("saves the item with its uploaded images and records the event", async () => {
		const image = await upload();
		const created = await testCrud.create(services(), input({ images: [image] }));
		expect(created.images.map((item) => item.id)).toEqual([image.id]);
		expect(captureServerEvent).toHaveBeenCalledWith("test_crud_created", testDb.adminId, {
			item_id: created.id,
			status: "draft",
		});
	});

	it("reports NOT_FOUND for unknown items", async () => {
		await expect(testCrud.get(services(), MISSING)).rejects.toMatchObject({ code: "NOT_FOUND" });
	});
});
// learn:end test

/** The engine's repeats (decision 0304): a write sent again after its answer was lost changes nothing more. */
describe("repeats", () => {
	const CLIENT_ID = "019a8f3c-2b1e-7a4d-9c3e-5f6a7b8c9d0e";

	it("a create sent again with its client id returns the same item, recorded and announced once", async () => {
		const first = await testCrud.create(services(), { ...input(), id: CLIENT_ID });
		const again = await testCrud.create(services(), { ...input(), id: CLIENT_ID });
		expect(first.id).toBe(CLIENT_ID);
		expect(again).toEqual(first);
		expect(await testDb.db.select().from(schema.testCrud).where(eq(schema.testCrud.id, CLIENT_ID))).toHaveLength(1);
		const audit = await testDb.db.select().from(schema.auditEvent).where(eq(schema.auditEvent.targetId, CLIENT_ID));
		expect(audit.map((row) => row.action)).toEqual(["test-crud.create"]);
		expect(captureServerEvent).toHaveBeenCalledTimes(1);
	});

	it("an id another creator's item has is a CONFLICT, and a taken slug is still refused on its field", async () => {
		await testDb.db.insert(schema.testCrud).values({ id: CLIENT_ID, slug: "theirs", title: "Theirs", createdBy: null });
		await expect(testCrud.create(services(), { ...input(), id: CLIENT_ID })).rejects.toMatchObject({
			code: "CONFLICT",
		});
		const error = await testCrud
			.create(services(), { ...input({ slug: "theirs" }), id: "019a8f3c-2b1e-7a4d-9c3e-000000000001" })
			.catch((caught: unknown) => caught);
		expect(error).toMatchObject({ code: "CONFLICT", fieldErrors: { slug: [expect.any(String)] } });
	});

	it("an edit sent again after it landed returns the item instead of a stale conflict", async () => {
		const created = await testCrud.create(services(), input());
		const edit = { ...input({ title: "Renamed", tags: ["a", "b"] }), id: created.id, updatedAt: created.updatedAt };
		const first = await testCrud.update(services(), edit);
		const again = await testCrud.update(services(), edit);
		expect(again).toMatchObject({ title: "Renamed", tags: ["a", "b"], updatedAt: first.updatedAt });
		const audit = await testDb.db.select().from(schema.auditEvent).where(eq(schema.auditEvent.targetId, created.id));
		expect(audit.map((row) => row.action)).toEqual(["test-crud.create", "test-crud.update"]);
		// The same old version with other values is still someone else's change: stale.
		const stale = await testCrud.update(services(), { ...edit, title: "Other" }).catch((caught: unknown) => caught);
		expect(isStaleError(stale)).toBe(true);
		// …and so is one that differs only in its images, which live in rows of their own.
		const image = await upload();
		const staleImages = await testCrud
			.update(services(), { ...edit, images: [image] })
			.catch((caught: unknown) => caught);
		expect(isStaleError(staleImages)).toBe(true);
	});
});

describe("update", () => {
	it("updates fields, and deletes the assets of images it dropped from Cloudinary at once", async () => {
		const [kept, dropped] = [await upload(), await upload()];
		const created = await testCrud.create(services(), input({ images: [kept, dropped] }));
		const updated = await testCrud.update(services(), {
			...input({ title: "Renamed", images: [kept] }),
			id: created.id,
			updatedAt: created.updatedAt,
		});
		expect(updated).toMatchObject({ title: "Renamed" });
		expect(updated.images.map((image) => image.id)).toEqual([kept.id]);
		expect(cloud.destroyed).toEqual([dropped.publicId]);
		// The row is gone too, once the asset is.
		expect(await testDb.db.select().from(schema.attachment).where(eq(schema.attachment.id, dropped.id))).toEqual([]);
		expect(captureServerEvent).toHaveBeenLastCalledWith("test_crud_updated", testDb.adminId, {
			item_id: created.id,
			change: "edit",
		});
	});

	it("keeps the removed row for the scheduled cleanup when Cloudinary is unreachable", async () => {
		const image = await upload();
		const created = await testCrud.create(services(), input({ images: [image] }));
		cloud.failDestroy();
		await testCrud.update(services(), { ...input(), id: created.id, updatedAt: created.updatedAt });
		const [row] = await testDb.db.select().from(schema.attachment).where(eq(schema.attachment.id, image.id));
		expect(row?.deletedAt).toBeInstanceOf(Date);
	});

	it("reports NOT_FOUND for an unknown id and records nothing", async () => {
		await expect(testCrud.update(services(), { ...input(), id: MISSING, updatedAt: VERSION })).rejects.toMatchObject({
			code: "NOT_FOUND",
		});
		expect(captureServerEvent).not.toHaveBeenCalled();
	});

	it("records the create and each edit with the fields it changed; an unchanged save records nothing", async () => {
		const created = await testCrud.create(services(), input());
		const edited = await testCrud.update(services(), {
			...input({ title: "Momo Palace", price: 150, body: "<p>New</p>" }),
			id: created.id,
			updatedAt: created.updatedAt,
		});
		const unchanged = await testCrud.update(services(), {
			...input({ title: "Momo Palace", price: 150, body: "<p>New</p>" }),
			id: created.id,
			updatedAt: edited.updatedAt,
		});
		// The body is compared but too long for the row: an edit of it alone is recorded, without values.
		await testCrud.update(services(), {
			...input({ title: "Momo Palace", price: 150, body: "<p>Newer</p>" }),
			id: created.id,
			updatedAt: unchanged.updatedAt,
		});
		const rows = await testDb.db
			.select()
			.from(schema.auditEvent)
			.where(eq(schema.auditEvent.targetId, created.id))
			.orderBy(asc(schema.auditEvent.createdAt));
		expect(rows).toMatchObject([
			{ action: "test-crud.create", targetLabel: "Momo Kitchen", after: { title: "Momo Kitchen", status: "draft" } },
			{
				action: "test-crud.update",
				targetLabel: "Momo Palace",
				before: { title: "Momo Kitchen", price: 100 },
				after: { title: "Momo Palace", price: 150 },
			},
			{ action: "test-crud.update", before: {}, after: {} },
		]);
	});

	it("refuses a save started from an older version, keeps the other save and its images, records nothing", async () => {
		const image = await upload();
		const created = await testCrud.create(services(), input({ images: [image] }));
		// Two sessions open the same version; the first saves.
		const first = await testCrud.update(services(), {
			...input({ title: "First session", images: [image] }),
			id: created.id,
			updatedAt: created.updatedAt,
		});
		captureServerEvent.mockClear();
		// The second, still on the old version, drops the image: refused, nothing changes or is deleted.
		const error = await testCrud
			.update(services(), { ...input({ title: "Second session" }), id: created.id, updatedAt: created.updatedAt })
			.catch((caught: unknown) => caught);
		expect(isStaleError(error)).toBe(true);
		expect(error).toMatchObject({ code: "CONFLICT", status: 409 });
		const current = await testCrud.get(services(), created.id);
		expect(current).toMatchObject({ title: "First session", updatedAt: first.updatedAt });
		expect(current.images.map((each) => each.id)).toEqual([image.id]);
		expect(cloud.destroyed).toEqual([]);
		expect(captureServerEvent).not.toHaveBeenCalled();
		// Starting again from the latest version works.
		await expect(
			testCrud.update(services(), {
				...input({ title: "Second session" }),
				id: created.id,
				updatedAt: current.updatedAt,
			}),
		).resolves.toMatchObject({ title: "Second session" });
	});
});

describe("status, delete and reads", () => {
	/** The audit rows about one item, oldest first. */
	const auditOf = (id: string) =>
		testDb.db
			.select()
			.from(schema.auditEvent)
			.where(eq(schema.auditEvent.targetId, id))
			.orderBy(asc(schema.auditEvent.createdAt));

	it("publishes, records the status change and makes the item public", async () => {
		const created = await testCrud.create(services(), input());
		await expect(testCrud.getPublished(services(), "momo-kitchen")).rejects.toMatchObject({
			code: "NOT_FOUND",
		});
		const published = await testCrud.setStatus(services({ ...ADMIN, requestId: "req-publish", ip: "203.0.113.7" }), {
			id: created.id,
			status: "published",
		});
		expect(published.status).toBe("published");
		expect((await auditOf(created.id)).slice(1)).toMatchObject([
			{
				action: "test-crud.publish",
				actorId: testDb.adminId,
				actorLabel: "admin@example.com",
				targetType: "test-crud",
				targetLabel: "Momo Kitchen",
				before: { status: "draft" },
				after: { status: "published" },
				requestId: "req-publish",
				ip: "203.0.113.7",
			},
		]);
		// Publishing again changes nothing, so nothing more is recorded.
		await testCrud.setStatus(services(), { id: created.id, status: "published" });
		expect(await auditOf(created.id)).toHaveLength(2);
		await testCrud.setStatus(services(), { id: created.id, status: "draft" });
		expect((await auditOf(created.id)).map((row) => row.action)).toEqual([
			"test-crud.create",
			"test-crud.publish",
			"test-crud.unpublish",
		]);
		await testCrud.setStatus(services(), { id: created.id, status: "published" });
		expect(captureServerEvent).toHaveBeenLastCalledWith("test_crud_updated", testDb.adminId, {
			item_id: created.id,
			change: "status",
			status: "published",
		});
		expect((await testCrud.getPublished(services(), "momo-kitchen")).title).toBe("Momo Kitchen");
		expect((await testCrud.get(services(), created.id)).status).toBe("published");
	});

	it("deletes items with their images' assets, records the count, and stays silent when nothing matched", async () => {
		const image = await upload();
		const a = await testCrud.create(services(), input({ slug: "a", images: [image] }));
		const b = await testCrud.create(services(), input({ slug: "b" }));
		captureServerEvent.mockClear();
		expect(await testCrud.remove(services(), [a.id, b.id, MISSING])).toEqual({ deleted: 2 });
		expect((await auditOf(a.id)).slice(1)).toMatchObject([
			{ action: "test-crud.delete", targetLabel: "Momo Kitchen", before: { title: "Momo Kitchen", status: "draft" } },
		]);
		expect(await auditOf(b.id)).toHaveLength(2);
		expect(await auditOf(MISSING)).toEqual([]);
		expect(cloud.destroyed).toEqual([image.publicId]);
		expect(captureServerEvent).toHaveBeenCalledWith("test_crud_deleted", testDb.adminId, { count: 2 });
		captureServerEvent.mockClear();
		expect(await testCrud.remove(services(), [MISSING])).toEqual({ deleted: 0 });
		expect(captureServerEvent).not.toHaveBeenCalled();
	});
});

describe("the own-records scope (decision 0444)", () => {
	/** A contributor: creates, and edits and deletes only what they created. */
	const OWNER: Actor = {
		id: "sita",
		isAdmin: false,
		permissions: ["test-crud:read", "test-crud:create", "test-crud:update-own", "test-crud:delete-own"],
	};
	const save = (actor: Actor, item: { id: string; updatedAt: string }, title: string) =>
		testCrud.update(services(actor), { ...input({ title }), id: item.id, updatedAt: item.updatedAt });
	const notOwn = { code: "FORBIDDEN", fieldErrors: { _form: [expect.any(String)] } };
	beforeEach(async () => {
		await testDb.db.insert(schema.user).values({ id: OWNER.id, name: "Sita", email: "sita@example.com" });
	});

	it("edits and deletes only the actor's own items, and each row says so", async () => {
		const mine = await testCrud.create(services(OWNER), input({ title: "Mine", slug: "mine" }));
		const theirs = await testCrud.create(services(), input({ title: "Theirs", slug: "theirs" }));
		expect(mine).toMatchObject({ canEdit: true, canDelete: true });

		const page = await testCrud.list(services(OWNER), {
			q: "",
			status: "all",
			tags: [],
			sort: "title",
			page: 1,
			pageSize: 10,
		});
		expect(page.items.map(({ title, canEdit, canDelete }) => ({ title, canEdit, canDelete }))).toEqual([
			{ title: "Mine", canEdit: true, canDelete: true },
			{ title: "Theirs", canEdit: false, canDelete: false },
		]);
		expect(await testCrud.get(services(OWNER), theirs.id)).toMatchObject({ canEdit: false, canDelete: false });
		// The admin (every permission) may change both.
		expect(await testCrud.get(services(), mine.id)).toMatchObject({ canEdit: true, canDelete: true });

		expect(await save(OWNER, mine, "Mine, edited")).toMatchObject({ title: "Mine, edited", canEdit: true });
		await expect(save(OWNER, theirs, "Taken")).rejects.toMatchObject(notOwn);
		expect((await testCrud.get(services(), theirs.id)).title).toBe("Theirs");

		// One item that isn't theirs refuses the whole delete: nothing goes.
		await expect(testCrud.remove(services(OWNER), [mine.id, theirs.id])).rejects.toMatchObject(notOwn);
		expect(await testDb.db.select().from(schema.testCrud)).toHaveLength(2);
		expect(await testCrud.remove(services(OWNER), [mine.id, MISSING])).toEqual({ deleted: 1 });
	});

	it("an item whose creator's account is gone belongs to no one", async () => {
		const orphan = await testCrud.create(services(OWNER), input({ title: "Orphan", slug: "orphan" }));
		await testDb.db.delete(schema.user).where(eq(schema.user.id, OWNER.id));
		await testDb.db.insert(schema.user).values({ id: OWNER.id, name: "Sita", email: "sita@example.com" });
		expect(await testCrud.get(services(OWNER), orphan.id)).toMatchObject({ canEdit: false, canDelete: false });
		await expect(testCrud.remove(services(OWNER), [orphan.id])).rejects.toMatchObject(notOwn);
	});

	it("the scope is two permissions: edit-own doesn't delete, and neither covers another's item", async () => {
		const EDITOR_OWN: Actor = { ...OWNER, permissions: ["test-crud:read", "test-crud:create", "test-crud:update-own"] };
		const mine = await testCrud.create(services(EDITOR_OWN), input());
		expect(mine).toMatchObject({ canEdit: true, canDelete: false });
		await expect(testCrud.remove(services(EDITOR_OWN), [mine.id])).rejects.toMatchObject({ code: "FORBIDDEN" });
		// With the whole permission, any item: the writer edits the contributor's.
		expect(await save({ ...WRITER, id: "admin-1" }, mine, "Edited by the team")).toMatchObject({ canEdit: true });
	});
});
