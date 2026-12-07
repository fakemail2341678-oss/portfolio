import type { LinkState } from "../types";

/** Who owns a link, as far as its redirect cares: a guest's or a banned account's never redirects (`mayPublish`, 0355). */
export type LinkOwner = { isGuest: boolean; banned?: boolean };

/**
 * Why a link doesn't redirect now, in the order the redirect checks (src/routes/l/$slug.ts).
 * The server says it with every link; /admin/links asks it again when Unblock shows at once.
 */
export function linkState(
	link: { blocked: boolean; active: boolean; expiresAt: Date | string | null },
	owner: LinkOwner,
	now: Date,
): LinkState {
	if (link.blocked) return "blocked";
	if (owner.banned) return "banned";
	if (owner.isGuest) return "guest";
	if (!link.active) return "paused";
	if (link.expiresAt && new Date(link.expiresAt) <= now) return "expired";
	return "live";
}
