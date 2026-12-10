import { useEffect, useId, useState } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { currentPushSubscription, pushPermission, pushSupported, subscribePush } from "@/lib/push/browser";
import type { PushEndpointInput, PushSettings, PushSubscriptionInput } from "@/lib/push/schema";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";

type Status = "checking" | "unsupported" | "blocked" | "off" | "on";

/** What a product's notification settings give the switch: its worker, the server's settings and its two writes. */
export type PushSwitchProps = {
	/** The product's worker (`/app/taskline/sw.js`); its folder without the slash is its scope (decision 0470). */
	worker: string;
	/** The server's key (null: push isn't offered, the switch renders nothing) and this sign-in's devices. */
	settings: PushSettings;
	/** Stores this device's subscription (the product's write through `useCrudMutation`). */
	onAdd: (input: PushSubscriptionInput) => Promise<unknown>;
	/** Forgets this device's subscription. */
	onRemove: (input: PushEndpointInput) => Promise<unknown>;
	className?: string;
};

/**
 * "Notifications on this device" (decision 0380): turns a product's web push on or off for the
 * browser in hand, beside its email settings. On means: the server has this browser's
 * subscription for the current sign-in. Turning it on asks for the browser's permission, so it
 * happens only on a click. Renders nothing when the server offers no push (no keys, a guest).
 *
 * The browser's state (permission, subscription) is read after hydration: the server can't know
 * it, so the first paint says "checking" in the same space.
 */
export function PushSwitch({ worker, settings, onAdd, onRemove, className }: PushSwitchProps) {
	const id = useId();
	const [status, setStatus] = useState<Status>("checking");
	const [busy, setBusy] = useState(false);
	const { key, endpoints } = settings;

	// The browser's own state, which the server can't render: read once mounted, and again when the server's list changes.
	useEffect(() => {
		let live = true;
		const read = async (): Promise<Status> => {
			if (!pushSupported()) return "unsupported";
			if (pushPermission() === "denied") return "blocked";
			const subscription = await currentPushSubscription(worker).catch(() => null);
			return subscription && endpoints.includes(subscription.endpoint) ? "on" : "off";
		};
		void read().then((next) => {
			if (live) setStatus(next);
		});
		return () => {
			live = false;
		};
	}, [worker, endpoints]);

	if (!key) return null;

	const change = async (on: boolean) => {
		setBusy(true);
		// Which side failed: the write hook already told the person about the server's refusals.
		let sent = false;
		try {
			if (on) {
				const input = await subscribePush(worker, key);
				if (!input) return setStatus(pushPermission() === "denied" ? "blocked" : "off");
				sent = true;
				await onAdd(input);
			} else {
				const subscription = await currentPushSubscription(worker);
				if (!subscription) return setStatus("off");
				sent = true;
				await onRemove({ endpoint: subscription.endpoint });
				await subscription.unsubscribe().catch(() => false);
			}
		} catch {
			if (!sent) toast.error(m.push_error_failed());
		} finally {
			setBusy(false);
		}
	};

	const text: Record<Status, () => string> = {
		checking: () => m.push_status_checking(),
		unsupported: () => m.push_status_unsupported(),
		blocked: () => m.push_status_blocked(),
		off: () => m.push_status_off(),
		on: () => m.push_status_on(),
	};

	return (
		<div className={cn("flex items-start justify-between gap-4", className)} data-testid="push-switch">
			<div className="flex min-w-0 flex-col gap-1">
				<label htmlFor={id} className="font-medium text-body">
					{m.push_label()}
				</label>
				<p className="min-h-10 text-caption text-muted-foreground" aria-live="polite" data-status={status}>
					{text[status]()}
				</p>
			</div>
			<Switch
				id={id}
				checked={status === "on"}
				disabled={busy || (status !== "on" && status !== "off")}
				onCheckedChange={(on) => void change(on)}
				className="mt-1"
				data-testid="push-switch-toggle"
			/>
		</div>
	);
}
