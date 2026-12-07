import { createServerFn } from "@tanstack/react-start";
import { type AdminTakedown, type AdminTakedownPage, takedownInputSchema } from "@/features/marquee/admin/schema";
import { marqueeTakedownList } from "@/features/marquee/admin/search";
import { zodInput } from "@/functions/_lib/validator";
import { bulkIdsSchema } from "@/lib/list/paging";
import { requirePermission } from "@/middleware/auth";
import { withServices } from "@/middleware/services";
import { marqueeAdmin } from "@/server/marquee/admin/context";
import * as takedowns from "@/server/marquee/admin/takedowns";

/** /admin/marquee/titles: the takedown list, read with `marquee:read`, changed with `marquee:moderate`, audited. */

export const listMarqueeTakedowns = createServerFn({ method: "GET" })
	.middleware([requirePermission("marquee:read"), withServices])
	.validator(zodInput(marqueeTakedownList.input))
	.handler(({ data, context }): Promise<AdminTakedownPage> => takedowns.listTakedowns(context, data));

export const blockMarqueeTitle = createServerFn({ method: "POST" })
	.middleware([requirePermission("marquee:moderate"), withServices])
	.validator(zodInput(takedownInputSchema))
	.handler(({ data, context }): Promise<AdminTakedown> => takedowns.blockTitle(marqueeAdmin(context), data));

export const unblockMarqueeTitles = createServerFn({ method: "POST" })
	.middleware([requirePermission("marquee:moderate"), withServices])
	.validator(zodInput(bulkIdsSchema()))
	.handler(
		({ data, context }): Promise<{ deleted: number }> => takedowns.unblockTitles(marqueeAdmin(context), data.ids),
	);
