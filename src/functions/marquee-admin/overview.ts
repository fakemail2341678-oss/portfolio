import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { AdminOverview } from "@/features/marquee/admin/schema";
import { MARQUEE_OVERVIEW_RANGES } from "@/features/marquee/admin/search";
import { zodInput } from "@/functions/_lib/validator";
import { requirePermission } from "@/middleware/auth";
import { withServices } from "@/middleware/services";
import { getOverview } from "@/server/marquee/admin/overview";

/** /admin/marquee: the numbers, read with `marquee:read`. */

const overviewInput = z.strictObject({ range: z.enum(MARQUEE_OVERVIEW_RANGES) });

export const getMarqueeOverview = createServerFn({ method: "GET" })
	.middleware([requirePermission("marquee:read"), withServices])
	.validator(zodInput(overviewInput))
	.handler(({ data, context }): Promise<AdminOverview> => getOverview(context, data.range));
