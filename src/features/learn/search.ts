import { z } from "zod";
import { SLUG_PATTERN } from "@/lib/slug";

/** The /dev/learn/reference URL contract's defaults (route files import this file, not ./schema.ts). */
export const LEARN_SEARCH_DEFAULTS = { q: "", area: "" } as const;

/**
 * The reference page's search: `q` searches the path and the reference, `area` picks a folder (by
 * its anchor). Not strict: links may carry other params. Bad values fall back to the defaults.
 */
export const learnSearchSchema = z.object({
	q: z.string().trim().max(120).default("").catch(""),
	area: z.string().max(120).default("").catch(""),
});

/** A lesson's URL param (`/dev/learn/<lesson>`): not a slug means no lesson, so no query is asked. */
export const learnLessonParamSchema = z.object({ lesson: z.string().max(80).regex(SLUG_PATTERN) });
