import "@tanstack/react-start/server-only";
import type { Permission } from "@/features/rbac/lib/permissions";
import { countRecentErrors } from "@/server/chaal/admin/health"; // @chaal
import type { Db } from "@/server/db/types";
import { countOpenReports } from "@/server/marquee/admin/reports"; // @marquee
import { countUnreadMessages } from "@/server/portfolio/messages/repository"; // @portfolio
import { countExpiredInvitations } from "@/server/taskline/admin/invitations"; // @taskline

/** One count of the dashboard's "Needs attention", and the read permission of the page it links to. */
type AttentionCounter = { permission: Permission; count: (db: Db, now: Date) => Promise<number> };

/**
 * The counters behind `ADMIN_ATTENTION` (`src/features/admin/lib/attention.ts`), by id,
 * each from its layer (decision 0320). A test holds the two lists to the same ids.
 */
export const ATTENTION_COUNTERS: Readonly<Record<string, AttentionCounter>> = {
	messages: { permission: "messages:read", count: (db) => countUnreadMessages(db) }, // @portfolio
	"taskline-invitations": { permission: "taskline:read", count: countExpiredInvitations }, // @taskline
	"marquee-reports": { permission: "marquee:read", count: (db) => countOpenReports(db) }, // @marquee
	"chaal-errors": { permission: "chaal:read", count: (db, now) => countRecentErrors(db, now.getTime()) }, // @chaal
};

/** The counts `permissions` may read, in parallel, in the counters' order. */
export function countAttention(db: Db, permissions: ReadonlyArray<Permission>, now: Date) {
	return Promise.all(
		Object.entries(ATTENTION_COUNTERS)
			.filter(([, counter]) => permissions.includes(counter.permission))
			.map(async ([id, counter]) => ({ id, count: await counter.count(db, now) })),
	);
}
