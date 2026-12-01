import "@tanstack/react-start/server-only";
import { eq } from "drizzle-orm";
import { MAX_PROFILES } from "@/features/marquee/profiles/lib/options";
import { pdProfile, pdReport } from "@/server/db/schema";
import type { Tx } from "@/server/db/types";
import type { GuestData } from "@/server/guests/data";
import { mergeProfiles } from "./library/repository";
import { mergeSaved } from "./library/saved/repository";
import { claimParties } from "./party/repository";
import { defaultProfile, lockProfiles, profilesOf } from "./profiles/repository";

/**
 * Marquee's guests (PLAN 12.5, "Guests"; decision 0236). A guest starts with nothing: its
 * default profile is made on its first save. The claim merges the guest's default
 * profile into the account's (the later progress wins, as `claimSandbox` merges labels;
 * My List, ♥ and likes join the account's, decision 0240) and hands any other profile
 * over as it is, while the account has room for it: past the limit it joins the default too.
 */
export const MARQUEE_GUEST_DATA: GuestData = {
	slug: "marquee",
	section: "marquee",
	seedGuestData: async () => {},
	claim: async (tx: Tx, fromUserId: string, toUserId: string) => {
		const profiles = await profilesOf(tx, fromUserId);
		if (profiles.length > 0) {
			const target = await defaultProfile(tx, toUserId);
			let count = (await lockProfiles(tx, toUserId)).length;
			for (const profile of profiles) {
				if (target && (profile.isDefault || count >= MAX_PROFILES)) {
					await mergeProfiles(tx, profile.id, target.id);
					await mergeSaved(tx, profile.id, target.id);
					await tx.delete(pdProfile).where(eq(pdProfile.id, profile.id));
				} else {
					await tx.update(pdProfile).set({ ownerId: toUserId }).where(eq(pdProfile.id, profile.id));
					count += 1;
				}
			}
		}
		await tx.update(pdReport).set({ reporterId: toUserId }).where(eq(pdReport.reporterId, fromUserId));
		await claimParties(tx, fromUserId, toUserId);
	},
};
