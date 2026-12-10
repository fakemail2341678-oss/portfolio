import { createMiddleware } from "@tanstack/react-start";
import { AppError } from "@/lib/errors";
import { withSession } from "./auth";
import { assertDev } from "./dev";

/**
 * Sikai's gate for a learner's own rows (decision 0451): NOT_FOUND outside a dev build (like
 * every /dev function, `requireDev`), then anyone signed in, guests included; anonymous calls get
 * UNAUTHORIZED. Adds `context.learner`, the user's id and whether they are a guest. Reading the
 * course needs none of this (0449): only progress does.
 */
export const requireSikaiUser = createMiddleware({ type: "function" })
	.middleware([withSession])
	.server(({ next, context }) => {
		assertDev();
		if (!context.session) throw new AppError("UNAUTHORIZED", "Authentication required");
		return next({
			context: { learner: { id: context.session.user.id, isGuest: context.session.isAnonymous === true } },
		});
	});

/**
 * Sikai's services after `requireSikaiUser`: `context.db` and `context.learner`. Every read and
 * write of progress is scoped to `learner.id`, so no permission is involved.
 */
export const withSikaiServices = createMiddleware({ type: "function" })
	.middleware([requireSikaiUser])
	.server(async ({ next, context }) => {
		const { db } = await import("@/server/db/client");
		return next({ context: { db, learner: context.learner } });
	});
