import { createMiddleware } from "@tanstack/react-start";
import { AppError } from "@/lib/errors";
import { withSession } from "./auth";

/**
 * Marquee's catalogue gate (PLAN 12.5, decision 0234): open to everyone, signed in or
 * not. Adds `context.catalog`: TMDB, its cache and the controls (takedowns, settings),
 * with the region and the kids' cap, or null when the catalogue isn't configured.
 * Anonymous calls over HTTP are limited per IP. Every function in src/functions/marquee
 * that reads the catalogue starts with it (tests/server/functions-guards.test.ts):
 *
 *   createServerFn({ method: "GET" })
 *     .middleware([withMarqueePublic])
 *     .validator(zodInput(hubInput))
 *     .handler(({ data, context }) => …);
 *
 * The server module is imported inside `.server()`, which the client build strips.
 */
export const withMarqueePublic = createMiddleware({ type: "function" })
	.middleware([withSession])
	.server(async ({ next, context }) => {
		const { marqueeCatalog } = await import("@/server/marquee/catalog/context");
		return next({ context: { catalog: await marqueeCatalog(context.session) } });
	});

/**
 * Marquee's library gate (PLAN 12.5, decision 0236): anyone with a session, guests
 * included. Rejects anonymous calls with UNAUTHORIZED, and adds `context.marqueeViewer`:
 * the user and the active profile (the `pd_profile` cookie's, when it names one of
 * theirs, else the default profile, made on the first call `on conflict do nothing`).
 */
export const requireMarqueeUser = createMiddleware({ type: "function" })
	.middleware([withSession])
	.server(async ({ next, context }) => {
		if (!context.session) throw new AppError("UNAUTHORIZED", "Authentication required");
		const [{ db }, { resolveViewer, PROFILE_COOKIE }, { getCookie }, { getLocale }] = await Promise.all([
			import("@/server/db/client"),
			import("@/server/marquee/profiles/service"),
			import("@tanstack/react-start/server"),
			import("@/paraglide/runtime"),
		]);
		const marqueeViewer = await resolveViewer(db, context.session, getCookie(PROFILE_COOKIE), getLocale());
		return next({ context: { marqueeViewer } });
	});

/**
 * The library's services: `context.db`, `context.viewer` (from `requireMarqueeUser`) and
 * `context.catalog` (for a series' seasons, through the catalogue service, so takedowns apply):
 *
 *   createServerFn({ method: "POST" })
 *     .middleware([requireMarqueeUser, withMarqueeServices])
 *     .validator(zodInput(progressInput))
 *     .handler(({ data, context }) => library.saveProgress(context, data));
 */
export const withMarqueeServices = createMiddleware({ type: "function" })
	.middleware([requireMarqueeUser])
	.server(async ({ next, context }) => {
		const [{ db }, { marqueeCatalog }] = await Promise.all([
			import("@/server/db/client"),
			import("@/server/marquee/catalog/context"),
		]);
		return next({ context: { db, viewer: context.marqueeViewer, catalog: await marqueeCatalog(context.session) } });
	});
