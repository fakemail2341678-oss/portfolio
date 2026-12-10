/**
 * The caches a section's service worker keeps (decision 0470), named by the worker's scope and
 * build, so one section's worker never touches another's and a new build drops the old one's:
 * `app:/ne/app/kharcha:files:<build>` holds its shell and every hashed file it fetched,
 * `app:<scope>:pages:<build>` the pages it served, for when the network is gone.
 */
const PREFIX = "app:";

/** The cache names of the worker at `scope` (`/app/kharcha`) in `build`; `own` starts every one of its caches. */
export const workerCaches = (scope: string, build: string) => ({
	own: `${PREFIX}${scope}:`,
	files: `${PREFIX}${scope}:files:${build}`,
	pages: `${PREFIX}${scope}:pages:${build}`,
});

/** Whether a cache holds a worker's saved pages: the signed-in person's, so they go when that person does. */
export const isPagesCache = (name: string): boolean => name.startsWith(PREFIX) && name.includes(":pages:");
