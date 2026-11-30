import { createServerFn } from "@tanstack/react-start";
import { type AdminReportPage, reportStatusInputSchema } from "@/features/marquee/admin/schema";
import { marqueeReportList } from "@/features/marquee/admin/search";
import { zodInput } from "@/functions/_lib/validator";
import { requirePermission } from "@/middleware/auth";
import { withServices } from "@/middleware/services";
import * as reports from "@/server/marquee/admin/reports";

/** /admin/marquee/reports: viewers' reports, read with `marquee:read`, resolved with `marquee:moderate`, audited. */

export const listMarqueeReports = createServerFn({ method: "GET" })
	.middleware([requirePermission("marquee:read"), withServices])
	.validator(zodInput(marqueeReportList.input))
	.handler(({ data, context }): Promise<AdminReportPage> => reports.listReports(context, data));

export const setMarqueeReportStatus = createServerFn({ method: "POST" })
	.middleware([requirePermission("marquee:moderate"), withServices])
	.validator(zodInput(reportStatusInputSchema))
	.handler(({ data, context }): Promise<{ changed: number }> => reports.setReportStatus(context, data));
