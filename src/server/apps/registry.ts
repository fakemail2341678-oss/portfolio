import "@tanstack/react-start/server-only";
import type { AppSlug } from "@/features/apps/lib/registry";
import { form, habit, link, note } from "@/server/db/schema";
import type { Db } from "@/server/db/types";
import type { GuestData } from "@/server/guests/data";
import { claimForms, formsUsage, seedForms } from "./forms/service";
import { claimHabits, habitsUsage, seedHabits } from "./habits/service";
import { claimLinks, linksUsage, seedLinks } from "./links/service";
import { claimNotes, notesUsage, seedNotes } from "./notes/service";
import type { Owned } from "./ownership";

/**
 * /admin/apps' numbers for one app: who has data (accounts, guests), how many rows of each
 * kind, and `parts`: how many of those rows are something (shared notes, published forms),
 * shown beside them but not added to the rows.
 */
export type AppUsage = {
	accounts: number;
	guests: number;
	rows: Record<string, number>;
	parts?: Record<string, number>;
};

/**
 * The server half of the apps registry (decision 0187); the client half,
 * src/features/apps/lib/registry.ts, holds what pages show. Each app gives its guest
 * sample rows and claim (src/server/guests/data.ts) and its usage numbers.
 * Add an app here and there.
 */
export type AppServer = GuestData & {
	slug: AppSlug;
	usage: (db: Db) => Promise<AppUsage>;
	/** The app's main table: whoever owns a row of it uses the app (/admin/apps counts each account once). */
	owned: Owned;
};

export const APP_SERVERS: ReadonlyArray<AppServer> = [
	{ slug: "notes", seedGuestData: seedNotes, claim: claimNotes, usage: notesUsage, owned: note },
	{ slug: "links", seedGuestData: seedLinks, claim: claimLinks, usage: linksUsage, owned: link },
	{ slug: "habits", seedGuestData: seedHabits, claim: claimHabits, usage: habitsUsage, owned: habit },
	{ slug: "forms", seedGuestData: seedForms, claim: claimForms, usage: formsUsage, owned: form },
];
