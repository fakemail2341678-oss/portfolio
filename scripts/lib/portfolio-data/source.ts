import type { ProjectSource } from "./types.ts";

/**
 * The public repository the case studies' "Source" links open (decision 0476): `git remote
 * get-url origin` without `.git`. The links show the default branch, so they follow the code.
 */
export const REPOSITORY = "https://github.com/fakemail2341678-oss/portfolio";

/**
 * A case study's source links: its code folder, its guide and the decision that founded it, each
 * a path from the repository's root (the decision with its heading's anchor, as the decisions'
 * index writes it). `tests/unit/portfolio-data.test.ts` checks that each one exists.
 */
export const sourceOf = (folder: string, guide: string, decision: string): ProjectSource => ({
	code: `${REPOSITORY}/tree/main/${folder}`,
	guide: `${REPOSITORY}/blob/main/${guide}`,
	decision: `${REPOSITORY}/blob/main/${decision}`,
});
