import "@tanstack/react-start/server-only";
import type { PortfolioStatus, PostDetail, PostInput, PostListItem, PostPage } from "@/features/portfolio/schema";
import type { PostListInput } from "@/features/portfolio/search";
import { type Localized, localizedValue } from "@/lib/i18n/localized";
import { changes } from "@/server/audit/record";
import { withAudit } from "@/server/db/crud";
import type { Services } from "@/server/services";
import { announcePages, type PortfolioWrite, postPage } from "../announce";
import { assertMayPublish, canPublish } from "../publish";
import * as repo from "./repository";

/** What the journal's server functions do after the permission check and validation (audited, 0173). */

/** Whether saves may change the status (publish or unpublish): portfolio:publish. */

type Reads = Pick<Services, "db" | "imageStore">;

const target = (item: { id: string; title: Localized }) => ({
	type: "post" as const,
	id: item.id,
	label: localizedValue(item.title, "en"),
});

const SUMMARIZED = ["title", "slug", "status", "tags"] as const;
const COMPARED = [...SUMMARIZED, "titleNe", "excerpt", "body", "cover"] as const;
const summary = (item: PostDetail) => ({
	title: item.title.en,
	titleNe: item.title.ne,
	slug: item.slug,
	status: item.status,
	tags: item.tags,
	excerpt: JSON.stringify(item.excerpt),
	body: JSON.stringify(item.body),
	cover: item.cover?.id ?? null,
});

export const list = ({ db, imageStore }: Reads, input: PostListInput): Promise<PostPage> =>
	repo.listPosts(db, input, imageStore);

export const get = ({ db, imageStore }: Reads, id: string): Promise<PostDetail> => repo.getPost(db, id, imageStore);

export const isSlugFree = ({ db }: Pick<Services, "db">, input: { slug: string; id?: string | undefined }) =>
	repo.isSlugFree(db, input.slug, input.id);

export async function create(services: PortfolioWrite, input: PostInput): Promise<PostDetail> {
	const { db, actor, imageStore } = services;
	const item = await withAudit(db, actor, async (tx, audit) => {
		const created = await repo.createPost(tx, input, {
			userId: actor.id,
			store: imageStore,
			canPublish: canPublish(actor),
		});
		audit({
			action: "post.create",
			target: target(created),
			after: { title: created.title.en, status: created.status },
		});
		return created;
	});
	if (item.status === "published") announcePages(services, [postPage(item)]);
	return item;
}

export async function update(
	services: PortfolioWrite,
	{ id, updatedAt, ...input }: PostInput & { id: string; updatedAt: string },
): Promise<PostDetail> {
	const { db, actor, imageStore } = services;
	const outcome = await withAudit(db, actor, async (tx, audit) => {
		const saved = await repo.updatePost(tx, id, input, {
			userId: actor.id,
			store: imageStore,
			canPublish: canPublish(actor),
			version: updatedAt,
		});
		const changed = changes(summary(saved.before), summary(saved.item), COMPARED, SUMMARIZED);
		if (changed) audit({ action: "post.update", target: target(saved.item), ...changed });
		return { ...saved, changed: Boolean(changed) };
	});
	// What was public before the save and what is now: a new slug leaves the old address behind.
	if (outcome.changed) {
		announcePages(services, [outcome.before, outcome.item].filter((item) => item.status === "published").map(postPage));
	}
	return outcome.item;
}

export async function setStatus(
	services: PortfolioWrite,
	{ id, status }: { id: string; status: PortfolioStatus },
): Promise<PostListItem> {
	const { db, actor, imageStore } = services;
	const outcome = await withAudit(db, actor, async (tx, audit) => {
		const result = await repo.setPostStatus(tx, id, status, imageStore);
		if (result.changed) {
			audit({
				action: status === "published" ? "post.publish" : "post.unpublish",
				target: target(result.item),
				before: { status: status === "published" ? "draft" : "published" },
				after: { status },
			});
		}
		return result;
	});
	if (outcome.changed) announcePages(services, [postPage(outcome.row)]);
	return outcome.item;
}

export async function remove(services: PortfolioWrite, ids: ReadonlyArray<string>): Promise<{ deleted: number }> {
	const { db, actor } = services;
	const items = await withAudit(db, actor, async (tx, audit) => {
		const deleted = await repo.deletePosts(tx, ids);
		// Deleting what is published takes it off the site, as unpublishing does (decision 0358).
		for (const item of deleted) assertMayPublish(actor, item.status === "published", false);
		audit(
			...deleted.map((item) => ({
				action: "post.delete" as const,
				target: target(item),
				before: { title: item.title.en, status: item.status },
			})),
		);
		return deleted;
	});
	// The pages are gone in every language.
	announcePages(
		services,
		items.filter((item) => item.status === "published").map((item) => ({ kind: "post" as const, slug: item.slug })),
	);
	return { deleted: items.length };
}
