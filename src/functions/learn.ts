import { createServerFn } from "@tanstack/react-start";
import {
	type LearnReference,
	type LearnSearchResult,
	type LearnSection,
	learnReferenceInputSchema,
	learnSearchInputSchema,
} from "@/features/learn/schema";
import { zodInput } from "@/functions/_lib/validator";
import { requireDev } from "@/middleware/dev";
import { getPath, getReference, search } from "@/server/learn/service";

/** /dev/learn's path: the sections of docs/learn.md, their code from the real files. Dev-only, like the page. */
export const getLearnPath = createServerFn({ method: "GET" })
	.middleware([requireDev])
	.handler((): Promise<LearnSection[]> => getPath());

/** /dev/learn/reference: every shared folder, and one folder's exports with their docs and uses. */
export const getLearnReference = createServerFn({ method: "GET" })
	.middleware([requireDev])
	.validator(zodInput(learnReferenceInputSchema))
	.handler(({ data }): Promise<LearnReference> => getReference(data.area));

/** Searches the path and the reference for every word of `q`. */
export const searchLearn = createServerFn({ method: "GET" })
	.middleware([requireDev])
	.validator(zodInput(learnSearchInputSchema))
	.handler(({ data }): Promise<LearnSearchResult> => search(data.q));
