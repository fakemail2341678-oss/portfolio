import { TriangleAlertIcon, XIcon } from "lucide-react";
import { type KeyboardEvent, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { NativeSelect } from "@/components/ui/native-select";
import { useSingleKeys } from "@/hooks/use-shortcuts";
import { currencySymbol } from "@/lib/i18n/intl";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import { SPLIT_METHOD_LABELS } from "../../groups/labels";
import { SPLIT_METHODS } from "../../money/lib/split";
import { ON_CLOTH } from "../../threads/components/thread-bar";
import type { ExpenseKind, KharchaPerson } from "../../types";
import {
	buildSplit,
	giveRest,
	methodOfKey,
	type RestField,
	restField,
	restReceiver,
	type SplitDraft,
	type SplitKeyed,
	type SplitPatch,
} from "../lib/split-model";
import { methodHelp, paidWords } from "../lib/split-words";
import { personLabel, personName, splitStatus } from "./split-field";
import { SplitFooter } from "./split-footer";
import { SplitMethodEditor } from "./split-method-editor";
import { SplitNumberInput } from "./split-number-input";
import { SplitPeopleList } from "./split-people-list";

/**
 * The split as its own step (Task 115a, the comp in `.impeccable/mocks/kharcha/split.html`;
 * lazy, opened by Edit split in the expense dialog, which it stands in for while open): who
 * paid, the method as a segmented row, one row per person (their plate and name, the field,
 * and their share or percent of the total), what is left to assign hatched with "Give it to
 * Sita", "Assigned X of Y" ruled twice, and the keys. Save split hands the draft back; Cancel,
 * Escape and Close drop what was changed here. Every control is native, so it works from the
 * keyboard alone, and the step adds ↑ ↓ between the people, = for the rest, 1 to 7 for the
 * method and Ctrl/⌘ Enter to save.
 */
export default function SplitDialog({
	draft,
	onSave,
	onClose,
	people,
	amountMinor,
	currency,
	kind,
	title,
	place,
}: {
	draft: SplitDraft;
	onSave: (draft: SplitDraft) => void;
	onClose: () => void;
	/** Everyone on it, the caller among them (`isMe`). */
	people: ReadonlyArray<KharchaPerson>;
	amountMinor: number;
	currency: string;
	kind: ExpenseKind;
	/** The expense's title or merchant as typed so far ("Dinner at Lakeside"). */
	title: string;
	/** The group it is in, said beside who paid. */
	place: string | null;
}) {
	const id = useId();
	const [working, setWorking] = useState(draft);
	/** The person whose row had the focus last: the remainder's "Give it to". */
	const [target, setTarget] = useState<string | null>(null);
	const body = useRef<HTMLDivElement>(null);
	const { on: singleKeys } = useSingleKeys();
	const nameOf = personName(people);
	const labelOf = personLabel(people);
	const built = amountMinor > 0 ? buildSplit(working, amountMinor, currency, kind) : null;
	const set: SplitPatch = (patch) => setWorking((current) => ({ ...current, ...patch }));
	const setValue = (key: SplitKeyed, personId: string, value: string) =>
		setWorking((current) => ({ ...current, [key]: { ...current[key], [personId]: value } }));
	const blocked = built !== null && !built.ok;
	const save = () => {
		if (!blocked) onSave(working);
	};
	const rest = built ? restField(working, built) : null;
	const receiver = restReceiver(working, rest, target);
	const give = (personId: string, only?: RestField) => {
		const next = built ? giveRest(working, built, personId, currency, only) : null;
		if (next) setWorking(next);
	};
	const paidLine = built?.ok
		? built.payers.map((payer) => paidWords(nameOf(payer.person), payer.amount, currency, kind, payer.person, people))
		: working.several
			? []
			: [paidWords(nameOf(working.payer), amountMinor, currency, kind, working.payer, people)];

	// keys: the step's own keyboard model (comp's key hints): ↑ and ↓ go between the people's
	// fields of one kind, = gives the focused field what is left, 1 to 7 choose the method
	// (Alt with them inside a text field, where a digit is typed), Ctrl/⌘ Enter saves.
	const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		const element = event.target as HTMLElement;
		const typing = element.matches("input:not([type=checkbox]):not([type=radio]), textarea, select");
		if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
			event.preventDefault();
			save();
			return;
		}
		const method = methodOfKey(event.code);
		// Bare digits are single-key shortcuts: off with the others (decision 0311); Alt works always.
		if (method && !event.ctrlKey && !event.metaKey && (event.altKey || (!typing && singleKeys))) {
			event.preventDefault();
			set({ method });
			return;
		}
		const field = element.dataset.splitField;
		const person = element.dataset.splitPerson;
		if (!field || !person || event.altKey || event.ctrlKey || event.metaKey) return;
		if (event.key === "ArrowDown" || event.key === "ArrowUp") {
			const all = [...(body.current?.querySelectorAll<HTMLElement>(`[data-split-field="${field}"]`) ?? [])];
			const next = all[all.indexOf(element) + (event.key === "ArrowDown" ? 1 : -1)];
			if (next) {
				event.preventDefault();
				next.focus();
			}
		} else if (event.key === "=" && (field === "exact" || field === "percent" || field === "paid")) {
			event.preventDefault();
			give(person, field);
		}
	};

	return (
		<Dialog open onOpenChange={(open) => !open && onClose()}>
			<DialogContent
				showCloseButton={false}
				className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl max-sm:inset-0 max-sm:top-0 max-sm:left-0 max-sm:h-dvh max-sm:max-h-dvh max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none max-sm:border-0"
				data-kh-split-step=""
				data-testid="kharcha-split-dialog"
			>
				<div
					className="flex h-13 shrink-0 items-center gap-1 bg-kh-cloth px-1.5 text-kh-on-cloth shadow-[inset_0_-2px_0_var(--kh-thread)] sm:hidden"
					data-testid="kharcha-split-bar"
				>
					<button type="button" onClick={onClose} className={ON_CLOTH}>
						<XIcon className="size-5" aria-hidden />
						<span className="sr-only">{m.common_cancel()}</span>
					</button>
					<p className="kh-display text-[1.1875rem]" aria-hidden>
						{m.kharcha_split_title()}
					</p>
				</div>
				<header className="flex items-start gap-3 border-kh-hair px-4 pt-4 pb-3 sm:border-b sm:px-6 sm:pt-5 sm:pb-4">
					<div className="flex min-w-0 flex-1 flex-col gap-1">
						<DialogTitle className="kh-display text-kh-head text-xl leading-tight sm:text-2xl">
							{title ? m.kharcha_split_step_title({ title }) : m.kharcha_split_step_untitled()}
						</DialogTitle>
						<DialogDescription className="text-kh-muted text-sm">
							{[...paidLine, ...(place ? [place] : [])].join(" · ") || m.kharcha_split_need_amount()}
						</DialogDescription>
					</div>
					<Button type="button" variant="ghost" size="icon" onClick={onClose} className="max-sm:hidden">
						<XIcon aria-hidden />
						<span className="sr-only">{m.dialog_close()}</span>
					</Button>
				</header>

				{/* biome-ignore lint/a11y/noStaticElementInteractions: the handler only adds keys to the native controls inside it. */}
				<div
					ref={body}
					className="flex min-h-0 flex-1 flex-col overflow-y-auto"
					// keys: the split step's own model over its native fields (see onKeyDown)
					onKeyDown={onKeyDown}
					onFocus={(event) => {
						const person = (event.target as HTMLElement).dataset.splitPerson;
						if (person) setTarget(person);
					}}
					data-testid="kharcha-split-editor"
				>
					<div className="flex flex-col gap-3 px-4 pt-3 sm:px-6 sm:pt-4">
						<div className="flex flex-wrap items-center gap-x-3 gap-y-1">
							<label htmlFor={`${id}-payer`} className="font-medium text-sm">
								{m.kharcha_split_paid_by()}
							</label>
							<NativeSelect
								id={`${id}-payer`}
								value={working.several ? "several" : working.payer}
								onChange={(event) =>
									event.target.value === "several"
										? set({ several: true })
										: set({ several: false, payer: event.target.value })
								}
								className="w-auto min-w-40"
								data-testid="kharcha-split-payer"
							>
								{working.people.map((personId) => (
									<option key={personId} value={personId}>
										{nameOf(personId)}
									</option>
								))}
								<option value="several">{m.kharcha_split_several()}</option>
							</NativeSelect>
						</div>
						{working.several ? (
							<SplitPeopleList
								people={working.people}
								everyone={people}
								nameOf={nameOf}
								render={(personId) => (
									<SplitNumberInput
										label={labelOf(personId, m.kharcha_split_paid_label_you, m.kharcha_split_paid_label)}
										prefix={currencySymbol(currency)}
										value={working.paid[personId] ?? ""}
										onChange={(value) => setValue("paid", personId, value)}
										field="paid"
										person={personId}
										testId="kharcha-split-paid"
									/>
								)}
							/>
						) : null}

						<fieldset className="min-w-0">
							<legend className="sr-only">{m.kharcha_split_how()}</legend>
							<div
								className="flex gap-0.5 overflow-x-auto rounded-lg border border-kh-hair bg-kh-ground p-1 [scrollbar-width:none]"
								data-testid="kharcha-split-methods"
							>
								{SPLIT_METHODS.map((method, index) => (
									<label
										key={method}
										className="kh-ease shrink-0 cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 font-medium text-kh-muted text-sm outline-none hover:text-kh-ink has-[:checked]:bg-kh-page has-[:checked]:text-kh-ink has-[:checked]:shadow-[inset_0_-2px_0_var(--kh-margin)] has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50"
									>
										<input
											type="radio"
											name={`${id}-method`}
											value={method}
											checked={working.method === method}
											onChange={() => set({ method })}
											aria-keyshortcuts={singleKeys ? `${index + 1} Alt+${index + 1}` : `Alt+${index + 1}`}
											className="sr-only"
										/>
										{SPLIT_METHOD_LABELS[method]()}
									</label>
								))}
							</div>
						</fieldset>
						<p className="text-caption text-kh-muted">{methodHelp(working.method, amountMinor, currency)}</p>
					</div>

					<SplitMethodEditor
						draft={working}
						set={set}
						setValue={setValue}
						people={people}
						nameOf={nameOf}
						built={built}
						amountMinor={amountMinor}
						currency={currency}
					/>

					<div className="px-4 pt-3 pb-4 sm:px-6">
						{/* Only the sentence is the status region: with the button inside, every change also read out its label (G44). */}
						<div
							className={cn(
								"flex min-h-12 items-center gap-3 rounded-md border px-3 py-2 text-sm",
								blocked ? "kh-hatch border-kh-owe font-semibold text-kh-owe" : "border-kh-hair bg-kh-page",
							)}
							data-testid="kharcha-split-status"
							data-ok={built?.ok ? "true" : "false"}
						>
							{blocked ? <TriangleAlertIcon className="size-4 shrink-0" aria-hidden /> : null}
							<output className="flex-1">{splitStatus(built, currency, kind, nameOf, people)}</output>
							{rest && receiver ? (
								<Button
									type="button"
									variant="outline"
									size="sm"
									className="shrink-0 bg-kh-page font-semibold text-kh-ink"
									onClick={() => give(receiver)}
									data-testid="kharcha-split-give"
								>
									{labelOf(receiver, m.kharcha_split_give_to_you, m.kharcha_split_give_to)}
								</Button>
							) : null}
						</div>
					</div>
				</div>

				<SplitFooter
					built={built}
					amountMinor={amountMinor}
					currency={currency}
					blocked={blocked}
					singleKeys={singleKeys}
					onClose={onClose}
					onSave={save}
				/>
			</DialogContent>
		</Dialog>
	);
}
