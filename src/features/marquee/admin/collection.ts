import { crudCollection } from "@/lib/crud/collection";
import { marqueeAdminKeys } from "./keys";
import type { AdminBillboard, AdminCollection, AdminReport, AdminSource, AdminTakedown } from "./schema";

/**
 * The admin lists' rows as TanStack DB collections (docs/guides/crud.md, "Writes").
 * Imported by components only, never by a route file or `queries.ts` (0189).
 */
export const marqueeSourceRows = crudCollection<AdminSource>("marquee-sources", marqueeAdminKeys.sources());
export const marqueeTakedownRows = crudCollection<AdminTakedown>("marquee-takedowns", marqueeAdminKeys.takedowns());
export const marqueeReportRows = crudCollection<AdminReport>("marquee-reports", marqueeAdminKeys.reports());
export const marqueeBillboardRows = crudCollection<AdminBillboard>("marquee-billboards", marqueeAdminKeys.billboards());
export const marqueeCollectionRows = crudCollection<AdminCollection>(
	"marquee-collections",
	marqueeAdminKeys.collections(),
);
