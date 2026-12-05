import { index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { session, user } from "./auth";

/**
 * Web push subscriptions (decision 0380): one row per browser that turned a product's
 * notifications on. `app` is the product ("taskline", "kharcha"), whose service worker made
 * the subscription; `endpoint` is the push service's URL for that browser, `p256dh` and
 * `auth` the keys a push is encrypted with.
 *
 * A row belongs to the sign-in that made it (`sessionId`): signing out, or a session ending
 * or revoked, deletes it, so a shared computer stops showing the last person's notifications.
 * One browser has one endpoint per worker: turning it on again, or as someone else, takes the row over.
 */
export const pushSubscription = pgTable(
	"push_subscription",
	{
		id: uuid().primaryKey().defaultRandom(),
		userId: text()
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		sessionId: text()
			.notNull()
			.references(() => session.id, { onDelete: "cascade" }),
		app: text().notNull(),
		endpoint: text().notNull().unique(),
		p256dh: text().notNull(),
		auth: text().notNull(),
		createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
	},
	(table) => [
		// What a delivery reads: a person's subscriptions to one product.
		index("push_subscription_user_app_idx").on(table.userId, table.app),
		index("push_subscription_session_idx").on(table.sessionId),
	],
);
