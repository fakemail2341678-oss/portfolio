import "@tanstack/react-start/server-only";
import { canGrant } from "@/features/rbac/types";
import type {
	PublicTestCrudDetail,
	PublicTestCrudPage,
	TestCrudCreateInput,
	TestCrudDetail,
	TestCrudInput,
	TestCrudListItem,
	TestCrudPage,
	TestCrudStatus,
} from "@/features/test-crud/schema";
import { TEST_CRUD_SCOPES } from "@/features/test-crud/schema";
import type { TestCrudListInput, TestCrudPublicListInput } from "@/features/test-crud/search";
import { ruleError } from "@/lib/errors";
import { m } from "@/paraglide/messages";
import { captureServerEvent } from "@/server/analytics/posthog";
import { purge } from "@/server/attachments/service";
import { changes } from "@/server/audit/record";
import { notFound, withAudit } from "@/server/db/crud";
import { assertOwnRecords, recordAccess } from "@/server/rbac/own";
import type { Services } from "@/server/services";
import * as repo from "./repository";

/**
 * What the Test CRUD server functions do once the permission check and input
 * validation have passed (src/functions/test-crud*.ts call these and nothing
 * else). Plain functions over the call's services, tested on PGlite. Every
 * change is audited in its own transaction (withAudit, decisions 0132 and 0173).
 * Editing and deleting have an own-records scope (TEST_CRUD_SCOPES, decision 0444).
 */

type Reads = Pick<Services, "db" | "imageStore">;

/** What the actor may do to each item they read (`canEdit`, `canDelete`). */
const accessOf = (actor: Services["actor"]) => recordAccess(actor, TEST_CRUD_SCOPES);

const target = (item: { id: string; title: string }) => ({
	type: "test-crud" as const,
	id: item.id,
	label: item.title,
});

/** What an edit compares, and what its audit row shows: the body and the image ids count, but are left out of the row (long). */
const SUMMARIZED = ["title", "slug", "summary", "status", "price", "phone", "tags"] as const;
const COMPARED = [...SUMMARIZED, "body", "images"] as const;
const summary = (item: Omit<TestCrudDetail, "images"> & { images: ReadonlyArray<{ id: string }> }) => ({
	title: item.title,
	slug: item.slug,
	summary: item.summary,
	status: item.status,
	price: item.price,
	phone: item.phone || null,
	tags: item.tags,
	body: item.body,
	images: item.images.map((image) => image.id),
});

// learn:start list
export const list = ({ db, imageStore, actor }: Services, input: TestCrudListInput): Promise<TestCrudPage> =>
	repo.listTestCrud(db, input, imageStore, accessOf(actor));
// learn:end list

export const listTags = ({ db }: Pick<Services, "db">): Promise<string[]> => repo.listTestCrudTags(db);

export const get = ({ db, imageStore, actor }: Services, id: string): Promise<TestCrudDetail> =>
	repo.getTestCrud(db, id, imageStore, accessOf(actor));

export const isSlugFree = ({ db }: Pick<Services, "db">, input: { slug: string; id?: string | undefined }) =>
	repo.isSlugFree(db, input.slug, input.id);

/**
 * A save may change whether the item is public only with `test-crud:publish` (decision 0355):
 * the form's status is the same act as the list's Publish, whose function asks for it.
 */
function assertMayPublish(actor: Services["actor"], before: TestCrudStatus, after: TestCrudStatus): void {
	if (before === after || canGrant(actor, ["test-crud:publish"])) return;
	throw ruleError("FORBIDDEN", "Missing permission: test-crud:publish", m.test_crud_error_publish());
}

/**
 * Creates an item. With the client's id it is safe to send again (decision 0304): a repeat
 * by its creator returns the item and records nothing twice.
 */
// learn:start create
export async function create({ db, actor, imageStore }: Services, input: TestCrudCreateInput): Promise<TestCrudDetail> {
	assertMayPublish(actor, "draft", input.status);
	const { item, repeat } = await withAudit(db, actor, async (tx, audit) => {
		const created = await repo.createTestCrud(tx, input, {
			userId: actor.id,
			store: imageStore,
			access: accessOf(actor),
		});
		if (!created.repeat) {
			audit({
				action: "test-crud.create",
				target: target(created.item),
				after: { title: created.item.title, status: created.item.status },
			});
		}
		return created;
	});
	if (!repeat) await captureServerEvent("test_crud_created", actor.id, { item_id: item.id, status: item.status });
	return item;
}
// learn:end create

/**
 * Saves the item and its images, if nobody changed it since `updatedAt` (else a
 * stale CONFLICT). With only `test-crud:update-own`, only an item the actor created.
 * Images it no longer uses are deleted from Cloudinary right away; if that fails,
 * the scheduled cleanup retries.
 */
export async function update(
	{ db, actor, imageStore }: Services,
	{ id, updatedAt, ...input }: TestCrudInput & { id: string; updatedAt: string },
): Promise<TestCrudDetail> {
	const { item, removed } = await withAudit(db, actor, async (tx, audit) => {
		await assertOwnRecords(actor, TEST_CRUD_SCOPES.edit, () => repo.testCrudCreators(tx, [id]));
		const saved = await repo.updateTestCrud(tx, id, input, {
			userId: actor.id,
			store: imageStore,
			access: accessOf(actor),
			version: updatedAt,
		});
		assertMayPublish(actor, saved.before.status, saved.item.status);
		const changed = changes(summary(saved.before), summary(saved.item), COMPARED, SUMMARIZED);
		if (changed) audit({ action: "test-crud.update", target: target(saved.item), ...changed });
		return saved;
	});
	await purge(db, imageStore, removed);
	await captureServerEvent("test_crud_updated", actor.id, { item_id: item.id, change: "edit" });
	return item;
}

/** Publish / unpublish; setting the status it already has records nothing. */
export async function setStatus(
	{ db, actor, imageStore }: Services,
	{ id, status }: { id: string; status: TestCrudStatus },
): Promise<TestCrudListItem> {
	const item = await withAudit(db, actor, async (tx, audit) => {
		const result = await repo.setTestCrudStatus(tx, id, status, imageStore, accessOf(actor));
		if (result.changed) {
			audit({
				action: status === "published" ? "test-crud.publish" : "test-crud.unpublish",
				target: target(result.item),
				before: { status: status === "published" ? "draft" : "published" },
				after: { status },
			});
		}
		return result.item;
	});
	await captureServerEvent("test_crud_updated", actor.id, { item_id: item.id, change: "status", status: item.status });
	return item;
}

/**
 * Deletes one or many (and their images), one audit row each; missing ids are ignored.
 * With only `test-crud:delete-own`, every item must be the actor's, or nothing is deleted.
 */
export async function remove(
	{ db, actor, imageStore }: Services,
	ids: ReadonlyArray<string>,
): Promise<{ deleted: number }> {
	const { items, removed } = await withAudit(db, actor, async (tx, audit) => {
		await assertOwnRecords(actor, TEST_CRUD_SCOPES.delete, () => repo.testCrudCreators(tx, ids));
		const result = await repo.deleteTestCrud(tx, ids);
		audit(
			...result.items.map((item) => ({
				action: "test-crud.delete" as const,
				target: target(item),
				before: { title: item.title, status: item.status },
			})),
		);
		return result;
	});
	await purge(db, imageStore, removed);
	if (items.length > 0) await captureServerEvent("test_crud_deleted", actor.id, { count: items.length });
	return { deleted: items.length };
}

// Public reads (/dev/test-crud): no actor, published rows only.

export const listPublished = ({ db, imageStore }: Reads, input: TestCrudPublicListInput): Promise<PublicTestCrudPage> =>
	repo.listPublishedTestCrud(db, input, imageStore);

/** Missing and draft slugs are both NOT_FOUND. */
export async function getPublished({ db, imageStore }: Reads, slug: string): Promise<PublicTestCrudDetail> {
	const item = await repo.getPublishedTestCrud(db, slug, imageStore);
	if (!item) throw notFound("Test CRUD item");
	return item;
}
