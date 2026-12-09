import { type ReactNode, useId } from "react";
import { currencySymbol, formatNumber } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { Money } from "../../kit/components/money-badge";
import type { KharchaPerson } from "../../types";
import { type BuiltSplit, minorOf, type SplitDraft, type SplitKeyed, type SplitPatch } from "../lib/split-model";
import { personLabel } from "./split-field";
import { SplitItemsEditor } from "./split-items-editor";
import { SplitNumberInput } from "./split-number-input";
import { SplitPeopleList } from "./split-people-list";

/** The chosen method's fields: a row per person with its control and their share, or the itemized bill. */
export function SplitMethodEditor({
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
	set: SplitPatch;
	setValue: (key: SplitKeyed, personId: string, value: string) => void;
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
		<SplitPeopleList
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
					<SplitNumberInput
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
			return (
				<SplitItemsEditor draft={draft} set={set} people={people} nameOf={nameOf} share={share} currency={currency} />
			);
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
