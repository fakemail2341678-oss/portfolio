import { z } from "zod";
import { SLUG_PATTERN } from "@/lib/slug";

/** A lesson's URL param (`/dev/learn/<lesson>`): not a slug means no lesson, so no query is asked. */
export const sikaiLessonParamSchema = z.object({ lesson: z.string().max(80).regex(SLUG_PATTERN) });

/** The search page's defaults, which its URL leaves out. */
export const SIKAI_SEARCH_DEFAULTS = { q: "" } as const;

/**
 * `/dev/learn/search?q=`: the words to look for; empty asks for them. Not strict: links may carry
 * other params. A bad value falls back to the default.
 */
export const sikaiSearchSchema = z.object({ q: z.string().trim().max(120).default("").catch("") });
