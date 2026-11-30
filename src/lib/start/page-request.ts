import { createIsomorphicFn } from "@tanstack/react-start";

/** What the root's `beforeLoad` knows about the page request (decision 0308). */
export type PageRequest = {
	/** The request's id, shown on a server-rendered status page; none after a client navigation. */
	requestId: string | undefined;
	/** The site's maintenance switch (`MAINTENANCE_MODE`): every page is the maintenance page. */
	maintenance: boolean;
};

/**
 * The page request, during SSR: its id (src/server/http/request-scope.ts) and the maintenance
 * switch. In the browser there is no page request (a navigation asks server functions, which
 * carry their own ids and refuse on their own), so nothing.
 */
export const readPageRequest = createIsomorphicFn()
	.server(async (): Promise<PageRequest> => {
		const [{ currentRequestId }, { serverEnv }] = await Promise.all([
			import("@/server/http/request-scope"),
			import("@/server/env"),
		]);
		return { requestId: currentRequestId(), maintenance: serverEnv.MAINTENANCE_MODE };
	})
	.client(async (): Promise<PageRequest> => ({ requestId: undefined, maintenance: false }));
