import { PlusIcon, Trash2Icon } from "lucide-react";
import { type ReactNode, useId } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toMajor } from "@/lib/i18n/currency";
import { currencySymbol } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { itemizedExtras } from "../../money/lib/split";
import type { KharchaPerson } from "../../types";
import { linesSubtotal, newLine, type SplitDraft, type SplitPatch } from "../lib/split-model";
import { SplitNumberInput } from "./split-number-input";
import { SplitPeopleList } from "./split-people-list";

/** An itemized bill: lines with who had each, then the service charge and VAT, with presets on the subtotal. */
export function SplitItemsEditor({
	draft,
	set,
	people,
	nameOf,
	share,
	currency,
}: {
	draft: SplitDraft;
	set: SplitPatch;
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
							<SplitNumberInput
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
					<SplitNumberInput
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
					<SplitNumberInput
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
			<SplitPeopleList people={draft.people} everyone={people} nameOf={nameOf} end={share} />
		</div>
	);
}
