import "@tanstack/react-start/server-only";
import type { GuestData } from "@/server/guests/data";
import { claimSandbox } from "./sandbox/claim";
import { seedSandbox } from "./sandbox/seed";

/**
 * Taskline's entry in `GUEST_DATA` (src/server/guests/data.ts): a guest's sandbox and its claim.
 * Only a guest started from Taskline's landing gets it as they start (decision 0391); one started
 * elsewhere starts it from Home, or the case study's demo link does.
 */
export const TASKLINE_GUEST_DATA: GuestData = {
	slug: "taskline",
	section: "taskline",
	seedGuestData: async (tx, userId, locale) => {
		await seedSandbox(tx, userId, locale);
	},
	claim: claimSandbox,
};
