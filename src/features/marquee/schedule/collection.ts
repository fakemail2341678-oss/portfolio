import { crudCollection } from "@/lib/crud/collection";
import { marqueeLibraryKeys } from "../keys";
import type { InboxData, InboxItem } from "./types";

/**
 * The bell's alerts as a TanStack DB collection over the inbox the layout loads, in every
 * language it was read in (decision 0333): opening the bell marks what it shows read at
 * once. Imported by components below Marquee's `<DbScope>` only (0189).
 */
export const marqueeInboxRows = crudCollection<InboxItem>(
	"marquee-inbox",
	[...marqueeLibraryKeys.all, "inbox"],
	(cached) => (cached as InboxData | undefined)?.items ?? [],
);
