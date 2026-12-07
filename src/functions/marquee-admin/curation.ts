import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
	type AdminBillboard,
	type AdminCollection,
	type AdminLayout,
	billboardInputSchema,
	billboardOrderInputSchema,
	billboardUpdateInputSchema,
	collectionInputSchema,
	collectionUpdateInputSchema,
	layoutInputSchema,
	type TitleOption,
	titleSearchInputSchema,
} from "@/features/marquee/admin/schema";
import { MARQUEE_PAGES } from "@/features/marquee/admin/search";
import { zodInput } from "@/functions/_lib/validator";
import { idSchema } from "@/lib/crud/schema";
import { bulkIdsSchema } from "@/lib/list/paging";
import { requirePermission } from "@/middleware/auth";
import { withServices } from "@/middleware/services";
import { marqueeCurator } from "@/server/marquee/admin/context";
import * as curation from "@/server/marquee/admin/curation";

/** /admin/marquee/billboard, /collections and /layout: read with `marquee:read`, changed with `marquee:curate`, every write audited. */

const layoutPage = z.strictObject({ page: z.enum(MARQUEE_PAGES) });

/** The title picker: it asks TMDB, so only someone who can curate may. */
export const searchMarqueeTitles = createServerFn({ method: "GET" })
	.middleware([requirePermission("marquee:curate"), withServices])
	.validator(zodInput(titleSearchInputSchema))
	.handler(({ data, context }): Promise<TitleOption[]> => curation.searchTitles(marqueeCurator(context), data.q));

// list: bounded, the billboards the admins curate by hand and reorder, shown whole in their order.
export const listMarqueeBillboards = createServerFn({ method: "GET" })
	.middleware([requirePermission("marquee:read"), withServices])
	.handler(({ context }): Promise<AdminBillboard[]> => curation.listBillboards(context));

export const getMarqueeBillboard = createServerFn({ method: "GET" })
	.middleware([requirePermission("marquee:read"), withServices])
	.validator(zodInput(idSchema))
	.handler(({ data, context }): Promise<AdminBillboard> => curation.getBillboard(context, data.id));

export const createMarqueeBillboard = createServerFn({ method: "POST" })
	.middleware([requirePermission("marquee:curate"), withServices])
	.validator(zodInput(billboardInputSchema))
	.handler(({ data, context }): Promise<AdminBillboard> => curation.createBillboard(marqueeCurator(context), data));

export const updateMarqueeBillboard = createServerFn({ method: "POST" })
	.middleware([requirePermission("marquee:curate"), withServices])
	.validator(zodInput(billboardUpdateInputSchema))
	.handler(({ data, context }): Promise<AdminBillboard> => curation.updateBillboard(marqueeCurator(context), data));

export const reorderMarqueeBillboards = createServerFn({ method: "POST" })
	.middleware([requirePermission("marquee:curate"), withServices])
	.validator(zodInput(billboardOrderInputSchema))
	.handler(
		({ data, context }): Promise<{ moved: number }> => curation.reorderBillboards(marqueeCurator(context), data),
	);

export const deleteMarqueeBillboards = createServerFn({ method: "POST" })
	.middleware([requirePermission("marquee:curate"), withServices])
	.validator(zodInput(bulkIdsSchema()))
	.handler(
		({ data, context }): Promise<{ deleted: number }> => curation.deleteBillboards(marqueeCurator(context), data.ids),
	);

// list: bounded, the collections the admins curate by hand and reorder, shown whole in their order.
export const listMarqueeCollections = createServerFn({ method: "GET" })
	.middleware([requirePermission("marquee:read"), withServices])
	.handler(({ context }): Promise<AdminCollection[]> => curation.listCollections(context));

export const getMarqueeAdminCollection = createServerFn({ method: "GET" })
	.middleware([requirePermission("marquee:read"), withServices])
	.validator(zodInput(idSchema))
	.handler(({ data, context }): Promise<AdminCollection> => curation.getCollection(context, data.id));

export const createMarqueeCollection = createServerFn({ method: "POST" })
	.middleware([requirePermission("marquee:curate"), withServices])
	.validator(zodInput(collectionInputSchema))
	.handler(({ data, context }): Promise<AdminCollection> => curation.createCollection(marqueeCurator(context), data));

export const updateMarqueeCollection = createServerFn({ method: "POST" })
	.middleware([requirePermission("marquee:curate"), withServices])
	.validator(zodInput(collectionUpdateInputSchema))
	.handler(({ data, context }): Promise<AdminCollection> => curation.updateCollection(marqueeCurator(context), data));

export const deleteMarqueeCollections = createServerFn({ method: "POST" })
	.middleware([requirePermission("marquee:curate"), withServices])
	.validator(zodInput(bulkIdsSchema()))
	.handler(
		({ data, context }): Promise<{ deleted: number }> => curation.deleteCollections(marqueeCurator(context), data.ids),
	);

export const getMarqueeLayout = createServerFn({ method: "GET" })
	.middleware([requirePermission("marquee:read"), withServices])
	.validator(zodInput(layoutPage))
	.handler(({ data, context }): Promise<AdminLayout> => curation.getLayout(context, data.page));

export const setMarqueeLayout = createServerFn({ method: "POST" })
	.middleware([requirePermission("marquee:curate"), withServices])
	.validator(zodInput(layoutInputSchema))
	.handler(({ data, context }): Promise<AdminLayout> => curation.saveLayout(marqueeCurator(context), data));
