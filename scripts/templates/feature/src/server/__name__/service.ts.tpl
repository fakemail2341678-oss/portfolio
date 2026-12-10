import "@tanstack/react-start/server-only";
import type {
{{#public}}
	Public__Pascal__Card,
	Public__Pascal__Page,
{{/public}}
	__Pascal__CreateInput,
	__Pascal__Detail,
	__Pascal__Input,
	__Pascal__Page,
} from "@/features/__name__/schema";
import { __UPPER___SCOPES } from "@/features/__name__/schema";
import type { __Pascal__ListInput{{#public}}, __Pascal__PublicListInput{{/public}} } from "@/features/__name__/search";
import { changes } from "@/server/audit/record";
import { {{#public}}notFound, {{/public}}withAudit } from "@/server/db/crud";
{{#public}}
import type { SitemapEntry } from "@/server/seo/sitemap";
{{/public}}
import { assertOwnRecords, recordAccess } from "@/server/rbac/own";
import type { Services } from "@/server/services";
import * as repo from "./repository";

/**
 * What the __Title__ server functions do once the permission check and input
 * validation have passed (src/functions/__name__*.ts call these and nothing
 * else). Plain functions over the call's services, tested on PGlite. Every
 * change is audited in its own transaction (withAudit, decisions 0132 and 0173).
 * Editing and deleting have an own-records scope (__UPPER___SCOPES, decision 0444).
 */
{{#public}}

type Reads = Pick<Services, "db">;
{{/public}}

/** What the actor may do to each item they read (`canEdit`, `canDelete`). */
const accessOf = (actor: Services["actor"]) => recordAccess(actor, __UPPER___SCOPES);

const target = (item: { id: string; title: {{#localized}}{ en: string }{{/localized}}{{^localized}}string{{/localized}} }) => ({
	type: "__name__" as const,
	id: item.id,
	label: item.title{{#localized}}.en{{/localized}},
});

/** What an edit compares, and what its audit row shows. */
const SUMMARIZED = ["title"{{#public}}, "slug"{{/public}}, "summary"{{#public}}, "published"{{/public}}] as const;
const COMPARED = SUMMARIZED;
const summary = (item: __Pascal__Detail) => ({
{{#localized}}
	title: [item.title.en, item.title.ne],
{{/localized}}
{{^localized}}
	title: item.title,
{{/localized}}
{{#public}}
	slug: item.slug,
{{/public}}
{{#localized}}
	summary: [item.summary.en, item.summary.ne],
{{/localized}}
{{^localized}}
	summary: item.summary,
{{/localized}}
{{#public}}
	published: item.published,
{{/public}}
});

export const list = ({ db, actor }: Services, input: __Pascal__ListInput): Promise<__Pascal__Page> =>
	repo.list__Pascal__(db, input, accessOf(actor));

export const get = ({ db, actor }: Services, id: string): Promise<__Pascal__Detail> =>
	repo.get__Pascal__(db, id, accessOf(actor));
{{#public}}

export const isSlugFree = ({ db }: Pick<Services, "db">, input: { slug: string; id?: string | undefined }) =>
	repo.isSlugFree(db, input.slug, input.id);
{{/public}}

/**
 * Creates an item. With the client's id it is safe to send again (decision 0304): a repeat
 * by its creator returns the item and records nothing twice.
 */
export async function create({ db, actor }: Services, input: __Pascal__CreateInput): Promise<__Pascal__Detail> {
	const { item } = await withAudit(db, actor, async (tx, audit) => {
		const created = await repo.create__Pascal__(tx, input, { userId: actor.id, access: accessOf(actor) });
		if (!created.repeat) {
			audit({
				action: "__name__.create",
				target: target(created.item),
				after: { title: created.item.title{{#localized}}.en{{/localized}} },
			});
		}
		return created;
	});
	return item;
}

/**
 * Saves the item, if nobody changed it since `updatedAt` (else a
 * stale CONFLICT). With only `__name__:update-own`, only an item the actor created.
 */
export async function update(
	{ db, actor }: Services,
	{ id, updatedAt, ...input }: __Pascal__Input & { id: string; updatedAt: string },
): Promise<__Pascal__Detail> {
	const { item } = await withAudit(db, actor, async (tx, audit) => {
		await assertOwnRecords(actor, __UPPER___SCOPES.edit, () => repo.__camel__Creators(tx, [id]));
		const saved = await repo.update__Pascal__(tx, id, input, { version: updatedAt, access: accessOf(actor) });
		const changed = changes(summary(saved.before), summary(saved.item), COMPARED, SUMMARIZED);
		if (changed) audit({ action: "__name__.update", target: target(saved.item), ...changed });
		return saved;
	});
	return item;
}

/**
 * Deletes one or many, one audit row each; missing ids are ignored.
 * With only `__name__:delete-own`, every item must be the actor's, or nothing is deleted.
 */
export async function remove({ db, actor }: Services, ids: ReadonlyArray<string>): Promise<{ deleted: number }> {
	const { items } = await withAudit(db, actor, async (tx, audit) => {
		await assertOwnRecords(actor, __UPPER___SCOPES.delete, () => repo.__camel__Creators(tx, ids));
		const result = await repo.delete__Pascal__(tx, ids);
		audit(
			...result.items.map((item) => ({
				action: "__name__.delete" as const,
				target: target(item),
				before: { title: item.title{{#localized}}.en{{/localized}} },
			})),
		);
		return result;
	});
	return { deleted: items.length };
}
{{#public}}

// Public reads (/__name__): no actor, published rows only.

export const listPublished = ({ db }: Reads, input: __Pascal__PublicListInput): Promise<Public__Pascal__Page> =>
	repo.listPublished__Pascal__(db, input);

/** Missing and draft slugs are both NOT_FOUND. */
export async function getPublished({ db }: Reads, slug: string): Promise<Public__Pascal__Card> {
	const item = await repo.getPublished__Pascal__(db, slug);
	if (!item) throw notFound("__Title__ item");
	return item;
}

/** The public pages, for the sitemap (src/server/seo/sitemap.ts). */
export async function sitemapEntries({ db }: Reads): Promise<SitemapEntry[]> {
	const pages = await repo.published__Pascal__Slugs(db);
	return [
		{ path: "/__name__" },
		...pages.map((page) => ({ path: `/__name__/${page.slug}`, lastmod: page.updatedAt })),
	];
}
{{/public}}
