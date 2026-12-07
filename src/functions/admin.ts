import { createServerFn } from "@tanstack/react-start";
import type { Dashboard } from "@/features/admin/lib/dashboard";
import { requireAdminAccess } from "@/middleware/auth";
import { withServices } from "@/middleware/services";
import { getDashboard as buildDashboard } from "@/server/admin/dashboard";

/**
 * The admin dashboard. Any admin-area user may open it (the area's own gate);
 * each part is filled only for the sections whose read permission they hold.
 */
export const getDashboard = createServerFn({ method: "GET" })
	.middleware([requireAdminAccess, withServices])
	.handler(({ context }): Promise<Dashboard> => buildDashboard(context.db, context.permissions));
