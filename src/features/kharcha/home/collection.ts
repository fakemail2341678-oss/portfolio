import { collectionPer, crudCollection } from "@/lib/crud/collection";
import { kharchaKeys } from "../keys";
import type { KharchaHome, KharchaMe, NotificationView } from "../types";
import { type ProfileRow, profileRow, type TodoRow, todoRow } from "./lib/home-rows";

/**
 * Home as TanStack DB collections (decision 0329): its to-dos and its updates, out of Home's
 * query, and the caller's profile out of `me`. A skipped recurring expense or a discarded
 * receipt leaves the to-dos at once, a new receipt joins them; an update read shows read; the
 * onboarding card goes and Home takes the order chosen as soon as it is sent. Counts (`unread`)
 * stay the server's until the refetch. Pages below the shell's `<DbScope>` import them.
 */

/** The caller's to-dos on Home. */
export const todoRows = collectionPer((userId: string) =>
	crudCollection<TodoRow>(`kharcha-todos:${userId}`, kharchaKeys.home(userId), (cached) =>
		((cached as KharchaHome | undefined)?.todos ?? []).map(todoRow),
	),
);

/** The newest notifications Home's Updates show. */
export const notificationRows = collectionPer((userId: string) =>
	crudCollection<NotificationView>(
		`kharcha-updates:${userId}`,
		kharchaKeys.home(userId),
		(cached) => (cached as KharchaHome | undefined)?.updates ?? [],
	),
);

/** The caller's profile, one row. */
export const profileRows = collectionPer((userId: string) =>
	crudCollection<ProfileRow>(`kharcha-profile:${userId}`, kharchaKeys.me(userId), (cached) => {
		const me = cached as KharchaMe | undefined;
		return me ? [profileRow(me)] : [];
	}),
);
