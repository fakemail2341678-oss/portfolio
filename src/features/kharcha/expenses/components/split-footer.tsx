import { Button } from "@/components/ui/button";
import { useShortcutLabel } from "@/hooks/use-shortcuts";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import { Money } from "../../kit/components/money-badge";
import { assignedOf, type BuiltSplit } from "../lib/split-model";
import { assignedPieces, SLOT_ASSIGNED, SLOT_TOTAL } from "../lib/split-words";

/** The split step's footer: "Assigned X of Y", Cancel and Save split, and the keys. */
export function SplitFooter({
	built,
	amountMinor,
	currency,
	blocked,
	singleKeys,
	onClose,
	onSave,
}: {
	built: BuiltSplit | null;
	amountMinor: number;
	currency: string;
	/** The split doesn't add up: Save split is off. */
	blocked: boolean;
	singleKeys: boolean;
	onClose: () => void;
	onSave: () => void;
}) {
	return (
		<footer className="flex shrink-0 flex-col gap-3 border-kh-hair border-t px-4 py-3 sm:px-6 sm:py-4">
			<div className="flex flex-wrap items-center gap-x-4 gap-y-3">
				<Assigned built={built} amountMinor={amountMinor} currency={currency} />
				<div className="grid flex-1 grid-cols-2 gap-2 max-sm:basis-full sm:ms-auto sm:flex sm:flex-none sm:justify-end">
					<Button type="button" variant="outline" onClick={onClose} className="sm:border-transparent sm:shadow-none">
						{m.common_cancel()}
					</Button>
					<Button
						type="button"
						onClick={onSave}
						disabled={blocked}
						aria-keyshortcuts="Control+Enter Meta+Enter"
						data-testid="kharcha-split-save"
					>
						{m.kharcha_split_save()}
					</Button>
				</div>
			</div>
			<KeyHints singleKeys={singleKeys} />
		</footer>
	);
}

/** "Assigned NPR 6,700.00 of NPR 6,840.00", the assigned amount ruled twice; the total alone when it can't be said. */
function Assigned({
	built,
	amountMinor,
	currency,
}: {
	built: BuiltSplit | null;
	amountMinor: number;
	currency: string;
}) {
	const assigned = built ? assignedOf(built, amountMinor) : null;
	const total = <Money amountMinor={amountMinor} currency={currency} size="md" />;
	return (
		// Inline, so the sentence keeps its spaces when it is read out.
		<p className="text-kh-muted text-sm" data-testid="kharcha-split-assigned">
			{assignedPieces(assigned).map((piece, index) =>
				piece === SLOT_TOTAL ? (
					// biome-ignore lint/suspicious/noArrayIndexKey: the pieces of one sentence, in its order.
					<span key={index} className="text-kh-ink">
						{total}
					</span>
				) : piece === SLOT_ASSIGNED && assigned !== null ? (
					// biome-ignore lint/suspicious/noArrayIndexKey: the pieces of one sentence, in its order.
					<span key={index} className="kh-double inline-block text-kh-ink">
						<Money amountMinor={assigned} currency={currency} size="md" />
					</span>
				) : (
					piece
				),
			)}
		</p>
	);
}

/** The step's keys, as the comp writes them under the footer (not on a phone, which has no keyboard to speak of). */
function KeyHints({ singleKeys }: { singleKeys: boolean }) {
	const save = useShortcutLabel("Mod+Enter");
	const key =
		"kh-figures inline-grid min-w-5 place-items-center rounded border border-kh-hair bg-kh-page px-1 text-[0.6875rem] leading-5";
	return (
		<ul
			className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-kh-muted max-sm:hidden"
			aria-label={m.kharcha_split_keys()}
		>
			<li className="flex items-center gap-1">
				<kbd className={key}>↑</kbd>
				<kbd className={key}>↓</kbd>
				<span>{m.kharcha_split_key_move()}</span>
			</li>
			<li className="flex items-center gap-1">
				<kbd className={key}>=</kbd>
				<span>{m.kharcha_split_key_fill()}</span>
			</li>
			<li className="flex items-center gap-1">
				{singleKeys ? null : <kbd className={key}>Alt</kbd>}
				<kbd className={key}>1</kbd>–<kbd className={key}>7</kbd>
				<span>{m.kharcha_split_key_method()}</span>
			</li>
			<li className="flex items-center gap-1">
				{/* Fixed width: "Ctrl" becomes "⌘" after hydration on Apple devices. */}
				<kbd className={cn(key, "w-14")}>{save}</kbd>
				<span>{m.kharcha_split_key_save()}</span>
			</li>
		</ul>
	);
}
