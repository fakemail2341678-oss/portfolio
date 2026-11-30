import { createMiddleware } from "@tanstack/react-start";
import { AppError } from "@/lib/errors";
import { sessionCaller } from "@/lib/session";
import { withSession } from "./auth";

/**
 * Kharcha's gate (docs/guides/kharcha.md, decision 0277): anyone signed in, guests
 * included (they have sample data of their own). Rejects anonymous calls with
 * UNAUTHORIZED; adds `context.kharchaUser`: the caller's id, whether they are a guest,
 * and their RBAC permissions. What they may see and change is the service's question,
 * answered by the resolvers (src/server/kharcha/access.ts) before anything else.
 */
export const requireKharchaUser = createMiddleware({ type: "function" })
	.middleware([withSession])
	.server(({ next, context }) => {
		if (!context.session) throw new AppError("UNAUTHORIZED", "Authentication required");
		return next({
			context: {
				kharchaUser: sessionCaller(context.session),
			},
		});
	});

/**
 * Kharcha's services: `context.db`, `context.user` (from `requireKharchaUser`),
 * `context.imageStore` (Cloudinary, for receipts; null when it isn't configured) and
 * `context.deliver` (instant notification emails in the background, Task 92):
 *
 *   createServerFn({ method: "POST" })
 *     .middleware([requireKharchaUser, withKharchaServices])
 *     .validator(zodInput(createExpenseInputSchema))
 *     .handler(({ data, context }) => expenses.createExpense(context, data));
 */
export const withKharchaServices = createMiddleware({ type: "function" })
	.middleware([requireKharchaUser])
	.server(async ({ next, context }) => {
		const [{ db }, { imageStore }, { backgroundDelivery }] = await Promise.all([
			import("@/server/db/client"),
			import("@/server/attachments/store"),
			import("@/server/kharcha/notify/deliver"),
		]);
		return next({ context: { db, imageStore, deliver: backgroundDelivery(db), user: context.kharchaUser } });
	});
