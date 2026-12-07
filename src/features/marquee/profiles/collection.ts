import { crudCollection } from "@/lib/crud/collection";
import { marqueeLibraryKeys } from "../keys";
import type { ProfileSummary, ProfilesData } from "./types";

/**
 * The account's profiles as a TanStack DB collection over the profiles page's query, in
 * every language it was read in (decision 0333): a new profile, an edit and a delete show
 * at once, go back if the server refuses, and are tried again after a lost answer. Imported
 * by components below Marquee's `<DbScope>` only (0189).
 */
export const marqueeProfileRows = crudCollection<ProfileSummary>(
	"marquee-profiles",
	[...marqueeLibraryKeys.all, "profiles"],
	(cached) => (cached as ProfilesData | undefined)?.profiles ?? [],
);
