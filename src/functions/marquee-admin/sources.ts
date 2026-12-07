import { createServerFn } from "@tanstack/react-start";
import {
	type AdminSource,
	sourceInputSchema,
	sourceOrderInputSchema,
	sourceStateInputSchema,
	sourceUpdateInputSchema,
} from "@/features/marquee/admin/schema";
import { zodInput } from "@/functions/_lib/validator";
import { idSchema } from "@/lib/crud/schema";
import { bulkIdsSchema } from "@/lib/list/paging";
import { requirePermission } from "@/middleware/auth";
import { withServices } from "@/middleware/services";
import { marqueeAdmin } from "@/server/marquee/admin/context";
import * as sources from "@/server/marquee/admin/sources";

/** /admin/marquee/sources: read with `marquee:read`, changed with `marquee:configure`, every write audited. */

// list: bounded, the sources the admins configured and reorder, shown whole in the watch page's order.
export const listMarqueeSources = createServerFn({ method: "GET" })
	.middleware([requirePermission("marquee:read"), withServices])
	.handler(({ context }): Promise<AdminSource[]> => sources.listSources(context));

export const getMarqueeSource = createServerFn({ method: "GET" })
	.middleware([requirePermission("marquee:read"), withServices])
	.validator(zodInput(idSchema))
	.handler(({ data, context }): Promise<AdminSource> => sources.getSource(context, data.id));

export const createMarqueeSource = createServerFn({ method: "POST" })
	.middleware([requirePermission("marquee:configure"), withServices])
	.validator(zodInput(sourceInputSchema))
	.handler(({ data, context }): Promise<AdminSource> => sources.createSource(marqueeAdmin(context), data));

export const updateMarqueeSource = createServerFn({ method: "POST" })
	.middleware([requirePermission("marquee:configure"), withServices])
	.validator(zodInput(sourceUpdateInputSchema))
	.handler(({ data, context }): Promise<AdminSource> => sources.updateSource(marqueeAdmin(context), data));

export const setMarqueeSourceState = createServerFn({ method: "POST" })
	.middleware([requirePermission("marquee:configure"), withServices])
	.validator(zodInput(sourceStateInputSchema))
	.handler(({ data, context }): Promise<AdminSource> => sources.setSourceState(marqueeAdmin(context), data));

export const reorderMarqueeSources = createServerFn({ method: "POST" })
	.middleware([requirePermission("marquee:configure"), withServices])
	.validator(zodInput(sourceOrderInputSchema))
	.handler(({ data, context }): Promise<{ moved: number }> => sources.reorderSources(marqueeAdmin(context), data.ids));

export const deleteMarqueeSources = createServerFn({ method: "POST" })
	.middleware([requirePermission("marquee:configure"), withServices])
	.validator(zodInput(bulkIdsSchema()))
	.handler(({ data, context }): Promise<{ deleted: number }> => sources.deleteSources(marqueeAdmin(context), data.ids));
