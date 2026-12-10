import "@tanstack/react-start/server-only";
import type { GuestData } from "@/server/guests/data";
import { claimProgress } from "./service";

/**
 * Sikai's guests (decision 0451): a guest started from the course (scope `sikai`, 0449) gets no
 * sample rows; the cards it marked read go with it to the account it signs up or in as, the
 * account's own marks winning. A deleted guest's rows go with it (`owner_id` cascades).
 */
export const SIKAI_GUEST_DATA: GuestData = {
	slug: "sikai",
	section: "sikai",
	seedGuestData: async () => {},
	claim: claimProgress,
};
