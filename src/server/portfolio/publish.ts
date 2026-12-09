import "@tanstack/react-start/server-only";
import { canGrant } from "@/features/rbac/types";
import { ruleError } from "@/lib/errors";
import { m } from "@/paraglide/messages";
import type { Services } from "@/server/services";

/**
 * What is public on the portfolio changes only with `portfolio:publish` (decisions 0176, 0355,
 * 0358): publishing and unpublishing by a save, and deleting what is published, which takes it
 * off the site as unpublishing does. `portfolio:update` alone edits drafts and published text.
 */

/** Whether the actor may change what is public. */
export const canPublish = (actor: Services["actor"]) => canGrant(actor, ["portfolio:publish"]);

/** The refusal of a change to what is public, for an actor without the permission. */
export const refusePublish = () =>
	ruleError("FORBIDDEN", "Missing permission: portfolio:publish", m.portfolio_error_publish());

/** Refuses a write that changes whether a row is public (`before`, `after`) without the permission. */
export function assertMayPublish(actor: Services["actor"], before: boolean, after: boolean): void {
	if (before === after || canPublish(actor)) return;
	throw refusePublish();
}
