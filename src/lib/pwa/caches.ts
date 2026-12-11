/**
 * The caches a section's service worker keeps (decisions 0470 and 0472), named by the worker's
 * scope and build, so one section's worker never touches another's and a new build drops the old
 * one's: `app:/ne/app/kharcha:files:<build>` holds its shell, its fixed files and every hashed file
 * it fetched, `app:<scope>:pages:<build>` the pages it served and `app:<scope>:reads:<build>` the
 * answers of the server functions it may keep, for when the network is gone.
 */
const PREFIX = "app:";

/** The cache names of the worker at `scope` (`/app/kharcha`) in `build`; `own` starts every one of its caches. */
export const workerCaches = (scope: string, build: string) => ({
	own: `${PREFIX}${scope}:`,
	files: `${PREFIX}${scope}:files:${build}`,
	pages: `${PREFIX}${scope}:pages:${build}`,
	reads: `${PREFIX}${scope}:reads:${build}`,
});

/**
 * Whether a cache holds what a signed-in person saw (a worker's saved pages or reads), so it goes
 * when that person does.
 */
export const isPrivateCache = (name: string): boolean =>
	name.startsWith(PREFIX) && (name.includes(":pages:") || name.includes(":reads:"));
