import "@tanstack/react-start/server-only";
import { and, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import {
	tlActivity,
	tlAutomation,
	tlComment,
	tlField,
	tlImport,
	tlInvitation,
	tlLabel,
	tlMember,
	tlNotification,
	tlProject,
	tlProjectMember,
	tlProjectUpdate,
	tlSavedView,
	tlStar,
	tlTask,
	tlTaskLabel,
	tlTaskWatcher,
	tlTimeEntry,
	tlWorkspace,
} from "@/server/db/schema";
import type { Tx } from "@/server/db/types";
import * as projects from "../projects/repository";
import * as workspaces from "../workspace/repository";

/**
 * The sandbox's claim (decision 0186): when a guest signs up or in, their sandbox
 * becomes the account's, or merges into the account's own. The seed is seed.ts.
 */

/** `base`, or the first of `base2`, `base3`… (shortened to six characters) not in `taken`. */
export function freeProjectKey(base: string, taken: ReadonlySet<string>): string {
	if (!taken.has(base)) return base;
	for (let suffix = 2; ; suffix++) {
		const candidate = `${base.slice(0, 6 - String(suffix).length)}${suffix}`;
		if (!taken.has(candidate)) return candidate;
	}
}

/** Points every id an automation names (a member, a label) at another: uuids, so a text replace is exact. */
async function replaceInAutomations(tx: Tx, from: string, to: string): Promise<void> {
	await tx.execute(
		sql`update ${tlAutomation} set trigger = replace(trigger::text, ${from}, ${to})::jsonb, conditions = replace(conditions::text, ${from}, ${to})::jsonb, actions = replace(actions::text, ${from}, ${to})::jsonb where position(${from} in trigger::text || conditions::text || actions::text) > 0`,
	);
}

/** Points every reference to one member at another (the claim's merge). */
async function remapMember(tx: Tx, from: string, to: string): Promise<void> {
	await tx.update(tlTask).set({ assigneeId: to }).where(eq(tlTask.assigneeId, from));
	await tx.update(tlTask).set({ reporterId: to }).where(eq(tlTask.reporterId, from));
	await tx.update(tlProject).set({ leadId: to }).where(eq(tlProject.leadId, from));
	await tx.update(tlActivity).set({ actorId: to }).where(eq(tlActivity.actorId, from));
	await tx.update(tlInvitation).set({ invitedById: to }).where(eq(tlInvitation.invitedById, from));
	await tx.update(tlProjectMember).set({ memberId: to }).where(eq(tlProjectMember.memberId, from));
	// Stars and watchers have the pair as their key: keep one row per pair.
	await tx.execute(
		sql`insert into ${tlStar} (member_id, project_id) select ${to}, project_id from ${tlStar} where member_id = ${from} on conflict do nothing`,
	);
	await tx.delete(tlStar).where(eq(tlStar.memberId, from));
	await tx.execute(
		sql`insert into ${tlTaskWatcher} (task_id, member_id) select task_id, ${to} from ${tlTaskWatcher} where member_id = ${from} on conflict do nothing`,
	);
	await tx.delete(tlTaskWatcher).where(eq(tlTaskWatcher.memberId, from));
	// Task 50: comments' authors and mentions, and who caused notifications.
	await tx.update(tlComment).set({ authorId: to }).where(eq(tlComment.authorId, from));
	await tx.execute(
		sql`update ${tlComment} set mentions = array_replace(mentions, ${from}::uuid, ${to}::uuid) where ${from}::uuid = any(mentions)`,
	);
	await tx.update(tlNotification).set({ actorId: to }).where(eq(tlNotification.actorId, from));
	// Saved views (Task 51): the guest's projects are distinct from the account's, so names can't collide.
	await tx.update(tlSavedView).set({ memberId: to }).where(eq(tlSavedView.memberId, from));
	// Time (Task 53): one timer runs per member, so the guest's stops first (what it counted is kept).
	await tx.execute(
		sql`update ${tlTimeEntry} set ended_at = now(), minutes = least(720, greatest(1, round(extract(epoch from now() - started_at) / 60)::int)) where member_id = ${from} and started_at is not null and ended_at is null`,
	);
	await tx.update(tlTimeEntry).set({ memberId: to }).where(eq(tlTimeEntry.memberId, from));
	// Automations (Task 56): who made a rule, and the members its conditions and actions name.
	await tx.update(tlAutomation).set({ createdById: to }).where(eq(tlAutomation.createdById, from));
	// Project updates (Task 57): who posted them.
	await tx.update(tlProjectUpdate).set({ authorId: to }).where(eq(tlProjectUpdate.authorId, from));
	await replaceInAutomations(tx, from, to);
	// Custom fields (Task 55): a person field's value is a member id.
	await tx.execute(
		sql`update ${tlTask} set fields = (select jsonb_object_agg(e.key, case when e.value = to_jsonb(${from}::text) and e.key in (select id::text from ${tlField} where type = 'member') then to_jsonb(${to}::text) else e.value end) from jsonb_each(${tlTask.fields}) as e) where exists (select 1 from jsonb_each(${tlTask.fields}) as e where e.value = to_jsonb(${from}::text))`,
	);
}

/**
 * Hands a guest's sandbox to an account (decision 0186's claim). With no sandbox of
 * its own the account simply takes it over. Otherwise the guest's projects, teammates
 * and history move into the account's sandbox: a project whose key is taken there
 * gets a suffix (WEB → WEB2), workspace labels merge by name, and what the guest did
 * becomes the account's. Quotas don't apply: nothing the guest made is lost.
 */
export async function claimSandbox(tx: Tx, fromUserId: string, toUserId: string): Promise<void> {
	const guest = await workspaces.sandboxOf(tx, fromUserId);
	if (!guest) return;
	const guestMember = await workspaces.memberOf(tx, guest.id, fromUserId);
	const accountName = (await workspaces.userName(tx, toUserId)) ?? "";
	const target = await workspaces.sandboxOf(tx, toUserId);
	// The guest's inbox is the account's now (Task 50).
	await tx.update(tlNotification).set({ userId: toUserId }).where(eq(tlNotification.userId, fromUserId));
	await tx.update(tlImport).set({ userId: toUserId }).where(eq(tlImport.userId, fromUserId));
	if (!target) {
		await tx.update(tlWorkspace).set({ ownerId: toUserId }).where(eq(tlWorkspace.id, guest.id));
		if (guestMember) {
			await tx
				.update(tlMember)
				.set({ userId: toUserId, displayName: accountName })
				.where(eq(tlMember.id, guestMember.id));
		}
		return;
	}
	const accountMember =
		(await workspaces.memberOf(tx, target.id, toUserId)) ??
		(await workspaces.insertMembers(tx, [{ workspaceId: target.id, userId: toUserId, displayName: accountName }]))[0];
	if (guestMember && accountMember) await remapMember(tx, guestMember.id, accountMember.id);
	// The teammates (everyone but the guest) move with their work.
	await tx
		.update(tlMember)
		.set({ workspaceId: target.id })
		.where(and(eq(tlMember.workspaceId, guest.id), guestMember ? ne(tlMember.id, guestMember.id) : undefined));
	const taken = await projects.projectKeys(tx, target.id);
	const moving = await tx.select().from(tlProject).where(eq(tlProject.workspaceId, guest.id));
	for (const project of moving) {
		const key = freeProjectKey(project.key, taken);
		taken.add(key);
		await tx.update(tlProject).set({ workspaceId: target.id, key }).where(eq(tlProject.id, project.id));
	}
	await tx.update(tlTask).set({ workspaceId: target.id }).where(eq(tlTask.workspaceId, guest.id));
	await tx.update(tlActivity).set({ workspaceId: target.id }).where(eq(tlActivity.workspaceId, guest.id));
	await tx.update(tlNotification).set({ workspaceId: target.id }).where(eq(tlNotification.workspaceId, guest.id));
	await tx.update(tlSavedView).set({ workspaceId: target.id }).where(eq(tlSavedView.workspaceId, guest.id));
	await tx.update(tlTimeEntry).set({ workspaceId: target.id }).where(eq(tlTimeEntry.workspaceId, guest.id));
	await tx
		.update(tlLabel)
		.set({ workspaceId: target.id })
		.where(and(eq(tlLabel.workspaceId, guest.id), sql`${tlLabel.projectId} is not null`));
	// Task 56: the projects' own automations go with them (a sandbox has no workspace rules).
	await tx
		.update(tlAutomation)
		.set({ workspaceId: target.id })
		.where(and(eq(tlAutomation.workspaceId, guest.id), sql`${tlAutomation.projectId} is not null`));
	await mergeWorkspaceLabels(tx, guest.id, target.id);
	// Task 55: the projects' own fields go with them (a sandbox has no workspace fields of its own to merge).
	await tx
		.update(tlField)
		.set({ workspaceId: target.id })
		.where(and(eq(tlField.workspaceId, guest.id), sql`${tlField.projectId} is not null`));
	// What's left (the guest's own member row) goes with the workspace.
	await tx.delete(tlWorkspace).where(eq(tlWorkspace.id, guest.id));
}

/** Workspace-wide labels: one the target has by name (any case) takes the guest's tasks; the rest move. */
async function mergeWorkspaceLabels(tx: Tx, fromWorkspaceId: string, toWorkspaceId: string): Promise<void> {
	const guestLabels = await tx
		.select()
		.from(tlLabel)
		.where(and(eq(tlLabel.workspaceId, fromWorkspaceId), isNull(tlLabel.projectId)));
	if (guestLabels.length === 0) return;
	const existing = await tx
		.select()
		.from(tlLabel)
		.where(and(eq(tlLabel.workspaceId, toWorkspaceId), isNull(tlLabel.projectId)));
	const byName = new Map(existing.map((label) => [label.name.toLowerCase(), label.id]));
	const moving: string[] = [];
	for (const label of guestLabels) {
		const same = byName.get(label.name.toLowerCase());
		if (!same) {
			moving.push(label.id);
			continue;
		}
		await tx.execute(
			sql`insert into ${tlTaskLabel} (task_id, label_id) select task_id, ${same} from ${tlTaskLabel} where label_id = ${label.id} on conflict do nothing`,
		);
		await replaceInAutomations(tx, label.id, same);
		await tx.delete(tlLabel).where(eq(tlLabel.id, label.id));
	}
	if (moving.length > 0) {
		await tx.update(tlLabel).set({ workspaceId: toWorkspaceId }).where(inArray(tlLabel.id, moving));
	}
}
