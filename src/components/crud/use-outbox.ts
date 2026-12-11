import { onlineManager } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useState, useSyncExternalStore } from "react";
import { type OutboxEntry, type OutboxReport, type OutboxSenders, outbox } from "@/lib/crud/outbox";

/** A kept write as a page shows it: `held` while a write or a sender has it, which can't be discarded. */
export type KeptEntry = OutboxEntry & { held: boolean };

/** While writes wait, how often a page looks again: a tab whose write held one may have closed since. */
const AGAIN_MS = 30_000;

const subscribeOnline = (changed: () => void) => onlineManager.subscribe(() => changed());

/** Whether the browser is online, as the write engine sees it (Query's `onlineManager`). */
function useOnline(): boolean {
	return useSyncExternalStore(
		subscribeOnline,
		() => onlineManager.isOnline(),
		() => true,
	);
}

/**
 * The creates `owner` (the signed-in user's id) has kept on this device (src/lib/crud/outbox.ts,
 * decision 0474). Sends the ones no page is sending through `senders`: when the page opens, when
 * the network comes back, when the tab is shown again, and every 30 s while some wait; `report`
 * hears how each ended. Drops another user's. Returns what a notice shows, every kept write while
 * offline and the ones no write is sending while online (a create in flight is no news), whether
 * the browser is online, and `discard`. Nothing on the server or before the page has hydrated.
 */
export function useOutbox(owner: string, senders: OutboxSenders, report: OutboxReport) {
	const [kept, setKept] = useState<KeptEntry[]>([]);
	const online = useOnline();
	const current = useEffectEvent(() => ({ senders, report }));
	useEffect(() => {
		if (!owner) return;
		const box = outbox();
		let stopped = false;
		let timer: ReturnType<typeof setTimeout> | undefined;
		const read = async () => {
			const [entries, held] = await Promise.all([box.entries(owner), box.held()]);
			if (stopped) return;
			const known = entries.filter((entry) => Object.hasOwn(current().senders, entry.kind));
			setKept(known.map((entry) => ({ ...entry, held: held.has(entry.id) })));
			clearTimeout(timer);
			if (known.length === 0) return;
			// timer: the next look while writes wait (their tab may close without a word), not pacing.
			timer = setTimeout(() => void look(), AGAIN_MS);
		};
		const look = async () => {
			if (onlineManager.isOnline()) {
				const { senders: now, report: tell } = current();
				await box.send(owner, now, tell);
			}
			await read();
		};
		void box.keepOnlyFor(owner).then(look);
		const stopChanges = box.onChange(() => void read());
		const stopOnline = onlineManager.subscribe((isOnline) => {
			if (isOnline) void look();
		});
		const shown = () => {
			if (document.visibilityState === "visible") void look();
		};
		document.addEventListener("visibilitychange", shown);
		return () => {
			stopped = true;
			clearTimeout(timer);
			stopChanges();
			stopOnline();
			document.removeEventListener("visibilitychange", shown);
		};
	}, [owner]);
	return {
		kept: kept.filter((entry) => !online || !entry.held),
		online,
		discard: (id: string) => outbox().discard(id),
	};
}
