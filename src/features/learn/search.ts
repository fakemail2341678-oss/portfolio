import { z } from "zod";

/** The /dev/learn/reference URL contract (route files import this, not ./schema.ts). */
export const LEARN_SEARCH_DEFAULTS = { q: "", area: "" } as const;

/**
 * The reference page's search: `q` searches the path and the reference, `area` picks a folder (by
 * its anchor). Not strict: links may carry other params. Bad values fall back to the defaults.
 */
export const learnSearchSchema = z.object({
	q: z.string().trim().max(120).default("").catch(""),
	area: z.string().max(120).default("").catch(""),
});
