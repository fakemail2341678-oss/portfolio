import "@tanstack/react-start/server-only";
import type { Services } from "@/server/services";
import type { CatalogServices } from "../catalog/service";
import type { MarqueeControls } from "../controls";
import { marqueeCache, marqueeControls, marqueeTmdb } from "../tmdb/store";

/**
 * What Marquee's admin services work with (decision 0237): the call's services and the
 * controls' cache, cleared after every write so this process sees the change at once.
 * Tests pass their own controls.
 */
export type MarqueeAdminServices = Services & { controls: Pick<MarqueeControls, "invalidate"> };

export const marqueeAdmin = (services: Services): MarqueeAdminServices => ({ ...services, controls: marqueeControls });

/** What curation works with (decision 0242): the same, and the catalogue a title is picked and read through. */
export type MarqueeCurator = MarqueeAdminServices & { catalog: CatalogServices | null };

export const marqueeCurator = (services: Services): MarqueeCurator => ({
	...marqueeAdmin(services),
	catalog: marqueeTmdb ? { tmdb: marqueeTmdb, cache: marqueeCache, controls: marqueeControls } : null,
});
