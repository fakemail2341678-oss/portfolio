import { PlusIcon, Trash2Icon, TriangleAlertIcon, XIcon } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { useShortcutLabel, useSingleKeys } from "@/hooks/use-shortcuts";
import { formatMoney, toMajor } from "@/lib/i18n/currency";
import { currencySymbol, formatNumber } from "@/lib/i18n/intl";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import { SPLIT_METHOD_LABELS } from "../../groups/labels";
import { Money } from "../../kit/components/money-badge";
import { PersonAvatar } from "../../kit/components/person-avatar";
import { itemizedExtras, SPLIT_METHODS } from "../../money/lib/split";
import { ON_CLOTH } from "../../threads/components/thread-bar";
import type { ExpenseKind, KharchaPerson } from "../../types";
import {
	assignedOf,
	type BuiltSplit,
	buildSplit,
	giveRest,
	linesSubtotal,
	minorOf,
	newLine,
	type RestField,
	restField,
	type SplitDraft,
} from "../lib/split-model";
import { personLabel, personName, splitStatus } from "./split-field";

type Patch = (patch: Partial<SplitDraft>) => void;
type Keyed = "exact" | "percent" | "shares" | "adjust" | "paid";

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
	const set: Patch = (patch) => setWorking((current) => ({ ...current, ...patch }));
	const setValue = (key: Keyed, personId: string, value: string) =>
		setWorking((current) => ({ ...current, [key]: { ...current[key], [personId]: value } }));
	const blocked = built !== null && !built.ok;
	const save = () => {
		if (!blocked) onSave(working);
	};
	const rest = built ? restField(working, built) : null;
	// The rest goes to the last person with nothing typed yet (the rows are typed top down), else to the row focused last;
	// never to someone only offered (`outside`), who isn't on it.
	const blank = rest
		? [...working.people]
				.reverse()
				.find((personId) => !working.outside.includes(personId) && !working[rest][personId]?.trim())
		: undefined;
	const receiver = blank ?? (target && working.people.includes(target) ? target : (working.people.at(-1) ?? null));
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
		const digit = /^Digit([1-7])$/.exec(event.code);
		// Bare digits are single-key shortcuts: off with the others (decision 0311); Alt works always.
		if (digit && !event.ctrlKey && !event.metaKey && (event.altKey || (!typing && singleKeys))) {
			const method = SPLIT_METHODS[Number(digit[1]) - 1];
			if (method) {
				event.preventDefault();
				set({ method });
			}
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
							<PeopleRows
								people={working.people}
								everyone={people}
								nameOf={nameOf}
								render={(personId) => (
									<NumberInput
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

					<MethodBody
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

				<footer className="flex shrink-0 flex-col gap-3 border-kh-hair border-t px-4 py-3 sm:px-6 sm:py-4">
					<div className="flex flex-wrap items-center gap-x-4 gap-y-3">
						<Assigned built={built} amountMinor={amountMinor} currency={currency} />
						<div className="grid flex-1 grid-cols-2 gap-2 max-sm:basis-full sm:ms-auto sm:flex sm:flex-none sm:justify-end">
							<Button
								type="button"
								variant="outline"
								onClick={onClose}
								className="sm:border-transparent sm:shadow-none"
							>
								{m.common_cancel()}
							</Button>
							<Button
								type="button"
								onClick={save}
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
			</DialogContent>
		</Dialog>
	);
}

/** "Asha paid NPR 6,840.00", "You got NPR 500.00 back". */
function paidWords(
	name: string,
	amountMinor: number,
	currency: string,
	kind: ExpenseKind,
	personId: string,
	people: ReadonlyArray<KharchaPerson>,
): string {
	const amount = formatMoney(amountMinor, currency);
	const me = people.find((person) => person.id === personId)?.isMe === true;
	if (kind === "refund")
		return me ? m.kharcha_split_you_got_back({ amount }) : m.kharcha_split_got_back({ name, amount });
	return me ? m.kharcha_split_you_paid({ amount }) : m.kharcha_split_paid({ name, amount });
}

/** What each method asks for, in a line under the methods. */
function methodHelp(method: SplitDraft["method"], amountMinor: number, currency: string): string {
	switch (method) {
		case "equal":
			return m.kharcha_split_help_equal();
		case "exact":
			return amountMinor > 0
				? m.kharcha_split_help_exact({ amount: formatMoney(amountMinor, currency) })
				: m.kharcha_split_need_amount();
		case "percent":
			return m.kharcha_split_help_percent();
		case "shares":
			return m.kharcha_split_help_shares();
		case "adjustment":
			return m.kharcha_split_adjust_help();
		case "itemized":
			return m.kharcha_split_help_itemized();
		case "full":
			return m.kharcha_split_help_full();
	}
}

function MethodBody({
	draft,
	set,
	setValue,
	people,
	nameOf,
	built,
	amountMinor,
	currency,
}: {
	draft: SplitDraft;
	set: Patch;
	setValue: (key: Keyed, personId: string, value: string) => void;
	people: ReadonlyArray<KharchaPerson>;
	nameOf: (personId: string) => string;
	built: BuiltSplit | null;
	amountMinor: number;
	currency: string;
}) {
	const labelOf = personLabel(people);
	const id = useId();
	const shareOf = (personId: string) =>
		built?.ok ? (built.shares.find((share) => share.person === personId)?.owed ?? 0) : null;
	const share = (personId: string) => {
		const owed = shareOf(personId);
		return owed === null ? null : <Money amountMinor={owed} currency={currency} size="sm" />;
	};
	/** An amount typed as a part of the total, while it is typed ("25.0%"). */
	const part = (personId: string) => {
		const typed = minorOf(draft.exact[personId], currency);
		if (amountMinor <= 0 || !Number.isFinite(typed)) return null;
		return (
			<span className="kh-figures text-caption text-kh-muted">
				{formatNumber(typed / amountMinor, { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 })}
			</span>
		);
	};
	const rows = (render: (personId: string) => ReactNode, end?: (personId: string) => ReactNode) => (
		<PeopleRows
			people={draft.people}
			everyone={people}
			nameOf={nameOf}
			payers={draft.several ? draft.people.filter((each) => minorOf(draft.paid[each], currency) > 0) : [draft.payer]}
			render={render}
			end={end}
		/>
	);
	switch (draft.method) {
		case "equal":
			return rows(
				(personId) => (
					<input
						type="checkbox"
						className="size-5 accent-[var(--kh-act)]"
						checked={draft.included.includes(personId)}
						onChange={(event) =>
							set({
								included: event.target.checked
									? draft.people.filter((each) => each === personId || draft.included.includes(each))
									: draft.included.filter((each) => each !== personId),
							})
						}
						aria-label={labelOf(personId, m.kharcha_split_include_you, m.kharcha_split_include)}
						data-split-field="include"
						data-split-person={personId}
						data-testid="kharcha-split-include"
					/>
				),
				share,
			);
		case "exact":
		case "percent":
		case "shares":
		case "adjustment": {
			const key = draft.method === "adjustment" ? "adjust" : draft.method;
			const label = (personId: string) =>
				draft.method === "exact"
					? labelOf(personId, m.kharcha_split_amount_label_you, m.kharcha_split_amount_label)
					: draft.method === "percent"
						? labelOf(personId, m.kharcha_split_percent_label_you, m.kharcha_split_percent_label)
						: draft.method === "shares"
							? labelOf(personId, m.kharcha_split_shares_label_you, m.kharcha_split_shares_label)
							: labelOf(personId, m.kharcha_split_adjust_label_you, m.kharcha_split_adjust_label);
			const money = draft.method === "exact" || draft.method === "adjustment";
			return rows(
				(personId) => (
					<NumberInput
						label={label(personId)}
						prefix={money ? currencySymbol(currency) : undefined}
						suffix={
							draft.method === "percent" ? "%" : draft.method === "shares" ? m.kharcha_split_shares_unit() : undefined
						}
						value={draft[key][personId] ?? ""}
						onChange={(value) => setValue(key, personId, value)}
						allowNegative={draft.method === "adjustment"}
						field={key}
						person={personId}
						testId={`kharcha-split-${draft.method}`}
					/>
				),
				draft.method === "exact" ? part : share,
			);
		}
		case "itemized":
			return <Itemized draft={draft} set={set} people={people} nameOf={nameOf} share={share} currency={currency} />;
		case "full":
			return (
				<fieldset>
					<legend className="sr-only">{m.kharcha_split_owes_all()}</legend>
					{rows(
						(personId) => (
							<input
								type="radio"
								name={`${id}-owes`}
								className="size-5 accent-[var(--kh-act)]"
								checked={draft.owesAll === personId}
								onChange={() => set({ owesAll: personId })}
								aria-label={labelOf(personId, m.kharcha_split_owes_all_label_you, m.kharcha_split_owes_all_label)}
								data-testid="kharcha-split-owes-all"
							/>
						),
						share,
					)}
				</fieldset>
			);
	}
}

/** An itemized bill: lines with who had each, then the service charge and VAT, with presets on the subtotal. */
function Itemized({
	draft,
	set,
	people,
	nameOf,
	share,
	currency,
}: {
	draft: SplitDraft;
	set: Patch;
	people: ReadonlyArray<KharchaPerson>;
	nameOf: (personId: string) => string;
	share: (personId: string) => ReactNode;
	currency: string;
}) {
	const id = useId();
	const symbol = currencySymbol(currency);
	const setLine = (key: string, patch: Partial<SplitDraft["lines"][number]>) =>
		set({ lines: draft.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)) });
	const subtotal = linesSubtotal(draft, currency);
	const presets = Number.isSafeInteger(subtotal) && subtotal > 0 ? itemizedExtras(subtotal) : null;
	/** A preset as the field's text: major units, ungrouped. */
	const text = (minor: number) => String(toMajor(minor, currency));
	return (
		<div className="flex flex-col gap-3" data-testid="kharcha-split-itemized">
			<ol className="flex flex-col gap-3 px-4 sm:px-6">
				{draft.lines.map((line, index) => (
					<li
						key={line.key}
						className="flex flex-col gap-2 rounded-md border border-kh-hair bg-kh-page p-2.5"
						data-testid="kharcha-split-line"
					>
						<div className="grid grid-cols-[minmax(0,1fr)_minmax(0,9rem)_auto] items-end gap-2">
							<span className="flex flex-col gap-1 text-caption">
								<label htmlFor={`${id}-${line.key}`}>{m.kharcha_split_line_label({ number: String(index + 1) })}</label>
								<Input
									id={`${id}-${line.key}`}
									value={line.label}
									maxLength={80}
									onChange={(event) => setLine(line.key, { label: event.target.value })}
								/>
							</span>
							<NumberInput
								label={m.kharcha_split_line_amount({ number: String(index + 1) })}
								visibleLabel
								prefix={symbol}
								value={line.amount}
								onChange={(value) => setLine(line.key, { amount: value })}
								field="line"
								person={line.key}
								testId="kharcha-split-line-amount"
							/>
							<Button
								type="button"
								variant="ghost"
								size="icon"
								disabled={draft.lines.length === 1}
								onClick={() => set({ lines: draft.lines.filter((each) => each.key !== line.key) })}
							>
								<Trash2Icon aria-hidden />
								<span className="sr-only">{m.kharcha_split_line_remove({ number: String(index + 1) })}</span>
							</Button>
						</div>
						<fieldset className="flex flex-wrap gap-1">
							<legend className="sr-only">{m.kharcha_split_line_who({ number: String(index + 1) })}</legend>
							{draft.people.map((personId) => (
								<label
									key={personId}
									className="kh-ease flex cursor-pointer items-center gap-1.5 rounded-full border border-kh-hair px-2.5 py-1 text-caption has-[:checked]:border-kh-ink has-[:checked]:bg-kh-sel has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50"
								>
									<input
										type="checkbox"
										className="size-3.5 accent-[var(--kh-act)]"
										checked={line.people.includes(personId)}
										onChange={(event) =>
											setLine(line.key, {
												people: event.target.checked
													? draft.people.filter((each) => each === personId || line.people.includes(each))
													: line.people.filter((each) => each !== personId),
											})
										}
									/>
									{nameOf(personId)}
								</label>
							))}
						</fieldset>
					</li>
				))}
			</ol>
			<div className="px-4 sm:px-6">
				<Button
					type="button"
					variant="outline"
					size="sm"
					onClick={() => set({ lines: [...draft.lines, newLine(draft.people)] })}
					data-testid="kharcha-split-add-line"
				>
					<PlusIcon aria-hidden />
					{m.kharcha_split_add_line()}
				</Button>
			</div>
			<div className="grid gap-3 px-4 sm:grid-cols-2 sm:px-6">
				<div className="flex flex-col gap-1">
					<NumberInput
						label={m.kharcha_split_service()}
						visibleLabel
						prefix={symbol}
						value={draft.service}
						onChange={(value) => set({ service: value })}
						testId="kharcha-split-service"
					/>
					{presets ? (
						<Button
							type="button"
							variant="link"
							size="sm"
							className="h-auto self-start px-0"
							onClick={() => set({ service: text(presets.service) })}
							data-testid="kharcha-split-service-preset"
						>
							{m.kharcha_split_service_preset()}
						</Button>
					) : null}
				</div>
				<div className="flex flex-col gap-1">
					<NumberInput
						label={m.kharcha_split_tax()}
						visibleLabel
						prefix={symbol}
						value={draft.tax}
						onChange={(value) => set({ tax: value })}
						testId="kharcha-split-tax"
					/>
					{presets ? (
						<Button
							type="button"
							variant="link"
							size="sm"
							className="h-auto self-start px-0"
							onClick={() => set({ service: text(presets.service), tax: text(presets.tax) })}
							data-testid="kharcha-split-tax-preset"
						>
							{m.kharcha_split_tax_preset()}
						</Button>
					) : null}
				</div>
			</div>
			<PeopleRows people={draft.people} everyone={people} nameOf={nameOf} end={share} />
		</div>
	);
}

/**
 * One row per person, ruled under each, as the comp draws them: their plate, their name (the
 * caller's own under "You", "paid" under a payer), a control, and at the end their share or
 * their part of the total.
 */
function PeopleRows({
	people,
	everyone,
	nameOf,
	payers = [],
	render,
	end,
}: {
	people: ReadonlyArray<string>;
	everyone: ReadonlyArray<KharchaPerson>;
	nameOf: (personId: string) => string;
	payers?: ReadonlyArray<string>;
	render?: (personId: string) => ReactNode;
	end?: ((personId: string) => ReactNode) | undefined;
}) {
	return (
		<ul className="flex flex-col divide-y divide-kh-rule border-kh-rule border-y">
			{people.map((personId) => {
				const person = everyone.find((each) => each.id === personId);
				const under = person?.isMe ? person.name : payers.includes(personId) ? m.kharcha_split_row_paid() : null;
				return (
					<li
						key={personId}
						className="grid min-h-15 grid-cols-[auto_minmax(0,1fr)_auto_minmax(3.5rem,auto)] items-center gap-3 px-4 py-2 sm:px-6"
						data-testid="kharcha-split-person"
					>
						{person ? <PersonAvatar name={person.name} color={person.color} /> : <span className="size-8" />}
						<span className="flex min-w-0 flex-col">
							<span className="truncate font-medium text-sm">{nameOf(personId)}</span>
							{under ? <span className="truncate text-caption text-kh-muted">{under}</span> : null}
						</span>
						{render ? render(personId) : <span />}
						<span className="text-end">{end ? end(personId) : null}</span>
					</li>
				);
			})}
		</ul>
	);
}

/** A number typed as text (Devanagari digits read), the currency's symbol inside it: the core says what is wrong with it. */
function NumberInput({
	label,
	visibleLabel = false,
	prefix,
	suffix,
	value,
	onChange,
	allowNegative = false,
	field,
	person,
	testId,
}: {
	label: string;
	visibleLabel?: boolean;
	prefix?: string | undefined;
	suffix?: string | undefined;
	value: string;
	onChange: (value: string) => void;
	allowNegative?: boolean;
	/** The step's keys: the fields ↑ and ↓ go between, and whose = gives the rest. */
	field?: string;
	person?: string;
	testId: string;
}) {
	const id = useId();
	return (
		<span className="flex flex-col gap-1">
			<label htmlFor={id} className={cn("text-caption", !visibleLabel && "sr-only")}>
				{label}
			</label>
			<span className="relative flex items-center gap-1.5">
				{prefix ? (
					<span className="pointer-events-none absolute start-3 text-caption text-kh-muted" aria-hidden>
						{prefix}
					</span>
				) : null}
				<Input
					id={id}
					value={value}
					onChange={(event) => onChange(event.target.value)}
					inputMode={allowNegative ? "text" : "decimal"}
					autoComplete="off"
					className={cn("kh-figures h-10 text-end font-semibold", prefix ? "w-32 ps-10 sm:w-36" : "w-24")}
					data-split-field={field}
					data-split-person={person}
					data-testid={testId}
				/>
				{suffix ? (
					<span className="text-caption text-kh-muted" aria-hidden>
						{suffix}
					</span>
				) : null}
			</span>
		</span>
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
	const parts =
		assigned === null
			? m.kharcha_split_total({ total: SLOT_TOTAL })
			: m.kharcha_split_assigned({ assigned: SLOT_ASSIGNED, total: SLOT_TOTAL });
	return (
		// Inline, so the sentence keeps its spaces when it is read out.
		<p className="text-kh-muted text-sm" data-testid="kharcha-split-assigned">
			{parts.split(SLOTS).map((piece, index) =>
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

/** Where the amounts go in the sentence: word joiners around a letter, which no translation writes. */
const SLOT_ASSIGNED = "\u2060A\u2060";
const SLOT_TOTAL = "\u2060T\u2060";
const SLOTS = new RegExp(`(${SLOT_ASSIGNED}|${SLOT_TOTAL})`);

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
