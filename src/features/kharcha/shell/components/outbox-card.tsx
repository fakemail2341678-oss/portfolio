import { useQueryClient } from "@tanstack/react-query";
import { CloudOffIcon } from "lucide-react";
import { toast } from "sonner";
import { useOutbox } from "@/components/crud/use-outbox";
import { useConfirm } from "@/components/dialogs/use-confirm";
import { errorMessage } from "@/components/errors/error-page";
import type { OutboxEntry } from "@/lib/crud/outbox";
import { formatMoney } from "@/lib/i18n/currency";
import { formatNumber } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { KHARCHA_KEPT, kharchaKeptSenders } from "../../lib/outbox";
import { refreshKharcha } from "../../lib/refresh";

/** What a kept create says in the card and its toasts: "Lunch · NPR 450.00", or its type when it has no title. */
function describe(entry: OutboxEntry): string {
	const input = (entry.variables ?? {}) as {
		kind?: string;
		title?: string;
		merchant?: string;
		amountMinor?: unknown;
		currency?: unknown;
	};
	const named =
		entry.kind === KHARCHA_KEPT.payment
			? m.kharcha_spend_type_payment()
			: input.title?.trim() ||
				input.merchant?.trim() ||
				(input.kind === "refund" ? m.kharcha_kind_refund() : m.kharcha_kind_expense());
	const amount =
		typeof input.amountMinor === "number" && typeof input.currency === "string"
			? formatMoney(input.amountMinor, input.currency)
			: null;
	return amount ? `${named} · ${amount}` : named;
}

/**
 * The expenses and payments saved on this device and not yet sent (decision 0474): a card above
 * the page's corner while some wait, each with Discard unless a write is sending it. While offline
 * it lists every one; online, only those that failed to send (they are tried again). The card's
 * page sends them: when it opens, when the network is back, and every 30 s while some wait.
 */
export function OutboxCard({ userId }: { userId: string }) {
	const queryClient = useQueryClient();
	const confirm = useConfirm();
	const { kept, online, discard } = useOutbox(userId, kharchaKeptSenders, {
		sent: (entry) => {
			void refreshKharcha(queryClient, userId);
			toast.success(entry.kind === KHARCHA_KEPT.payment ? m.kharcha_settle_recorded() : m.kharcha_expense_added());
		},
		refused: (entry, error) =>
			void toast.error(m.kharcha_outbox_refused({ what: describe(entry) }), { description: errorMessage(error) }),
	});
	if (kept.length === 0) return null;
	const drop = async (entry: OutboxEntry) => {
		const ok = await confirm({
			title: m.kharcha_outbox_discard_title({ what: describe(entry) }),
			description: m.kharcha_outbox_discard_description(),
			confirmLabel: m.crud_write_discard(),
			destructive: true,
		});
		if (ok) await discard(entry.id);
	};
	return (
		<aside
			aria-label={m.kharcha_outbox_label()}
			className="fixed start-4 end-24 bottom-20 z-30 rounded-lg border border-kh-hair bg-kh-page p-3 text-caption text-kh-ink shadow-[0_2px_4px_rgb(0_0_0/0.12),0_10px_24px_rgb(0_0_0/0.14)] md:start-auto md:end-4 md:bottom-4 md:w-80 print:hidden"
			data-testid="kharcha-outbox"
		>
			<p className="flex items-center gap-2 font-semibold">
				<CloudOffIcon className="size-4 shrink-0" aria-hidden />
				{m.kharcha_outbox_title({ count: formatNumber(kept.length) })}
			</p>
			<p className="mt-1 text-kh-muted" role="status">
				{online ? m.kharcha_outbox_retrying() : m.kharcha_outbox_offline()}
			</p>
			<ul className="mt-2 space-y-1">
				{kept.map((entry) => (
					<li key={entry.id} className="flex items-baseline justify-between gap-3" data-testid="kharcha-outbox-item">
						<span className="kh-figures min-w-0 truncate">{describe(entry)}</span>
						{entry.held ? null : (
							<button
								type="button"
								className="shrink-0 rounded-sm font-medium text-kh-mark underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-kh-thread"
								onClick={() => void drop(entry)}
							>
								{m.crud_write_discard()}
							</button>
						)}
					</li>
				))}
			</ul>
		</aside>
	);
}
