import { minorDigits } from "@/lib/i18n/currency";
import { parseLocaleNumber } from "@/lib/i18n/intl";
import { type Debt, expenseDebts } from "../../money/lib/ledger";
import {
	computeShares,
	FULL_BP,
	type ItemizedLine,
	type Paid,
	payersProblem,
	type Share,
	SPLIT_METHODS,
	type Split,
	type SplitMethod,
	type SplitProblem,
	splitPeople,
} from "../../money/lib/split";
import type { ExpenseKind } from "../../types";

/**
 * The split editor's state (Task 90): what the caller typed,
 * as text (Devanagari digits read), turned into the money core's `Split` and payers on
 * every change. Pure: the editor shows its problem and its sentence live, and the dialog
 * saves what `buildSplit` gives. Each method keeps its own numbers, so switching back and
 * forth loses nothing.
 */

export type DraftLine = { key: string; label: string; amount: string; people: string[] };

export type SplitDraft = {
	/** Everyone on it, in the order shares are entered (the caller first). */
	people: string[];
	/** Who paid: one person, or several with `paid` each. */
	payer: string;
	several: boolean;
	paid: Record<string, string>;
	method: SplitMethod;
	/** `equal`: who is in. */
	included: string[];
	exact: Record<string, string>;
	percent: Record<string, string>;
	shares: Record<string, string>;
	adjust: Record<string, string>;
	lines: DraftLine[];
	service: string;
	tax: string;
	/** `full`: who owes all of it. */
	owesAll: string;
	/**
	 * People shown to choose from but not on the split until the caller gives them something:
	 * a group's members an edited expense never named. Equal and the bill's lines leave them
	 * unticked; amounts, percents, shares and adjustments leave them out until one is typed.
	 */
	outside: string[];
};

let lineSeq = 0;
export const newLine = (people: ReadonlyArray<string>): DraftLine => ({
	key: `line-${++lineSeq}`,
	label: "",
	amount: "",
	people: [...people],
});

/** A fresh split among `people`, paid by the caller, by `method` (the group's or the caller's default). */
export function newDraft(people: ReadonlyArray<string>, meId: string, method: SplitMethod = "equal"): SplitDraft {
	const ordered = [meId, ...people.filter((person) => person !== meId)];
	return {
		people: ordered,
		payer: meId,
		several: false,
		paid: {},
		method,
		included: [...ordered],
		exact: {},
		percent: {},
		shares: Object.fromEntries(ordered.map((person) => [person, "1"])),
		adjust: {},
		lines: [newLine(ordered)],
		service: "",
		tax: "",
		owesAll: ordered.find((person) => person !== meId) ?? meId,
		outside: [],
	};
}

/** Major units as text, for a field: "1500.5", never grouped (the fields read Devanagari digits too). */
export const asText = (minor: number, digits: number) =>
	digits === 0 ? String(minor) : (minor / 10 ** digits).toFixed(digits).replace(/\.?0+$/, "");

/** The draft of an expense being edited: its people, payers and split as they were entered. */
export function draftFrom(
	split: Split,
	payers: ReadonlyArray<{ personId: string; amountMinor: number }>,
	people: ReadonlyArray<string>,
	meId: string,
	digits: number,
): SplitDraft {
	const named = [...new Set([...people, ...splitPeople(split), ...payers.map((payer) => payer.personId)])];
	const draft = newDraft(named, named.includes(meId) ? meId : (named[0] ?? meId), split.method);
	const [only, ...more] = payers;
	draft.several = more.length > 0;
	draft.payer = only?.personId ?? draft.payer;
	draft.paid = Object.fromEntries(payers.map((payer) => [payer.personId, asText(payer.amountMinor, digits)]));
	switch (split.method) {
		case "equal":
			draft.included = [...split.people];
			break;
		case "exact":
			draft.exact = Object.fromEntries(split.parts.map((part) => [part.person, asText(part.amount, digits)]));
			break;
		case "percent":
			draft.percent = Object.fromEntries(split.parts.map((part) => [part.person, asText(part.bp, 2)]));
			break;
		case "shares":
			draft.shares = Object.fromEntries(split.parts.map((part) => [part.person, String(part.weight)]));
			break;
		case "adjustment":
			draft.adjust = Object.fromEntries(split.parts.map((part) => [part.person, asText(part.adjust, digits)]));
			break;
		case "itemized":
			draft.lines = split.lines.map((line) => ({
				...newLine(line.people),
				label: line.label,
				amount: asText(line.amount, digits),
			}));
			draft.service = split.service ? asText(split.service, digits) : "";
			draft.tax = split.tax ? asText(split.tax, digits) : "";
			break;
		case "full":
			draft.owesAll = split.person;
			break;
	}
	return draft;
}

/**
 * The draft with `people` on it now: someone new joins every method (in equal, in every
 * line, one share), someone gone leaves; their numbers are kept in case they come back.
 * With `join` false (an edited expense, given its group's other members), someone new is
 * only offered: `outside`, on nothing until the caller gives them something.
 */
export function withPeople(draft: SplitDraft, people: ReadonlyArray<string>, meId: string, join = true): SplitDraft {
	const ordered = [meId, ...people.filter((person) => person !== meId)];
	const added = ordered.filter((person) => !draft.people.includes(person));
	const joining = join ? added : [];
	const kept = (list: ReadonlyArray<string>) => [...list.filter((person) => ordered.includes(person)), ...joining];
	return {
		...draft,
		people: ordered,
		payer: ordered.includes(draft.payer) ? draft.payer : meId,
		included: kept(draft.included),
		shares: { ...Object.fromEntries(joining.map((person) => [person, "1"])), ...draft.shares },
		lines: draft.lines.map((line) => ({ ...line, people: kept(line.people) })),
		owesAll: ordered.includes(draft.owesAll) ? draft.owesAll : (ordered.find((person) => person !== meId) ?? meId),
		outside: [...draft.outside.filter((person) => ordered.includes(person)), ...(join ? [] : added)],
	};
}

/** Typed text as a number: empty is 0, anything else not a plain decimal is NaN (the core calls that invalid). */
const number = (text: string | undefined): number => parseLocaleNumber(text ?? "") ?? 0;
/** `value` in units of `scale` as a whole number; NaN when it has more decimals than that (a mistake, not a rounding). */
const whole = (value: number, scale: number) => {
	const scaled = value * scale;
	return Math.abs(scaled - Math.round(scaled)) > 1e-6 ? Number.NaN : Math.round(scaled);
};
/** Typed text as minor units of `currency` (empty is 0); more decimals than it has is NaN, as the amount field refuses them. */
export const minorOf = (text: string | undefined, currency: string) => whole(number(text), 10 ** minorDigits(currency));
/** "33.33" (%) as basis points: 3333; a third decimal is NaN. */
const basisPoints = (text: string | undefined) => whole(number(text), FULL_BP / 100);

/** The core's `Split` from the draft (everyone on it named, a zero where nothing was typed, except `outside`). */
export function splitOf(draft: SplitDraft, currency: string): Split {
	const { people } = draft;
	// Someone only offered (`outside`) is on it once something is typed for them.
	const named = (typed: Record<string, string>) =>
		people.filter((person) => !draft.outside.includes(person) || Boolean(typed[person]?.trim()));
	switch (draft.method) {
		case "equal":
			return { method: "equal", people: people.filter((person) => draft.included.includes(person)) };
		case "exact":
			return {
				method: "exact",
				parts: named(draft.exact).map((person) => ({ person, amount: minorOf(draft.exact[person], currency) })),
			};
		case "percent":
			return {
				method: "percent",
				parts: named(draft.percent).map((person) => ({ person, bp: basisPoints(draft.percent[person]) })),
			};
		case "shares":
			return {
				method: "shares",
				parts: named(draft.shares).map((person) => ({ person, weight: number(draft.shares[person]) })),
			};
		case "adjustment":
			return {
				method: "adjustment",
				parts: named(draft.adjust).map((person) => ({ person, adjust: minorOf(draft.adjust[person], currency) })),
			};
		case "itemized":
			return {
				method: "itemized",
				lines: draft.lines.map(
					(line): ItemizedLine => ({
						label: line.label.trim(),
						amount: minorOf(line.amount, currency),
						people: people.filter((person) => line.people.includes(person)),
					}),
				),
				service: minorOf(draft.service, currency),
				tax: minorOf(draft.tax, currency),
			};
		case "full":
			return { method: "full", person: draft.owesAll };
	}
}

export function payersOf(draft: SplitDraft, amountMinor: number, currency: string): Paid[] {
	if (!draft.several) return [{ person: draft.payer, amount: amountMinor }];
	return draft.people
		.map((person) => ({ person, amount: minorOf(draft.paid[person], currency) }))
		.filter((payer) => payer.amount !== 0);
}

/** The subtotal of a bill's lines, in minor units (NaN once a line isn't a number). */
export const linesSubtotal = (draft: SplitDraft, currency: string) =>
	draft.lines.reduce((sum, line) => sum + minorOf(line.amount, currency), 0);

export type BuiltSplit =
	| { ok: true; split: Split; payers: Paid[]; shares: Share[]; debts: Debt[] }
	| { ok: false; split: Split; problem: SplitProblem; where: "payers" | "split" };

/** What the draft says for `amountMinor`: the split, payers, shares and debts, or the first problem in it. */
export function buildSplit(draft: SplitDraft, amountMinor: number, currency: string, kind: ExpenseKind): BuiltSplit {
	const split = splitOf(draft, currency);
	const payers = payersOf(draft, amountMinor, currency);
	const unpaid = payersProblem(amountMinor, payers);
	if (unpaid) return { ok: false, split, problem: unpaid, where: "payers" };
	const result = computeShares(amountMinor, split);
	if (!result.ok) return { ok: false, split, problem: result.problem, where: "split" };
	return { ok: true, split, payers, shares: result.shares, debts: expenseDebts(kind, payers, result.shares) };
}

/** The fields a remainder can go to: what someone paid, their amount, or their percent. */
export type RestField = "paid" | "exact" | "percent";

/**
 * What is left of the total, given to `person` (the split step's "Give it to Sita" and its
 * `=` key): added to what they paid while the payers fall short or go over, else to their
 * amount or percent while those do. With `only`, just when the remainder goes to that field
 * (the `=` typed in it). Null when there is nothing to give: a problem of another kind, or a
 * method with no remainder. Never takes them below zero.
 */
export function giveRest(
	draft: SplitDraft,
	built: BuiltSplit,
	person: string,
	currency: string,
	only?: RestField,
): SplitDraft | null {
	const field = restField(draft, built);
	if (built.ok || field === null || (only && only !== field)) return null;
	const left = "left" in built.problem ? built.problem.left : 0;
	if (field === "percent") {
		const typed = basisPoints(draft.percent[person]);
		if (Number.isNaN(typed)) return null;
		const next = Math.max(0, typed + left);
		return { ...draft, percent: { ...draft.percent, [person]: asText(next, 2) } };
	}
	const digits = minorDigits(currency);
	const typed = minorOf(draft[field][person], currency);
	if (Number.isNaN(typed)) return null;
	const next = Math.max(0, typed + left);
	return { ...draft, [field]: { ...draft[field], [person]: asText(next, digits) } };
}

/** Which field the draft's remainder can go to, or null when its problem isn't a remainder. */
export function restField(draft: SplitDraft, built: BuiltSplit): RestField | null {
	if (built.ok) return null;
	const { problem } = built;
	if (built.where === "payers") return draft.several && problem.code === "unassigned" ? "paid" : null;
	if (draft.method === "exact" && problem.code === "unassigned") return "exact";
	if (draft.method === "percent" && problem.code === "percent") return "percent";
	return null;
}

/**
 * How much of `amountMinor` the draft gives out ("Assigned NPR 6,700 of NPR 6,840"): all of
 * it once the split adds up, the total less what is left while the amounts or the percents
 * fall short or go over, and null when another problem (the payers' among them) means it can't be said.
 */
export function assignedOf(built: BuiltSplit, amountMinor: number): number | null {
	if (built.ok) return amountMinor;
	const { problem } = built;
	if (built.where === "payers") return null;
	if (problem.code === "unassigned") return amountMinor - problem.left;
	if (problem.code === "percent") return amountMinor - Math.round((amountMinor * problem.left) / FULL_BP);
	return null;
}

/** The split step's draft, changed a few fields at a time. */
export type SplitPatch = (patch: Partial<SplitDraft>) => void;

/** The draft's per-person fields: what the step's number inputs write. */
export type SplitKeyed = "exact" | "percent" | "shares" | "adjust" | "paid";

/**
 * Who "Give it to" gives the remainder of `rest` to: the last person on the split with
 * nothing typed in that field yet (the rows are typed top down), else `target` (the row
 * focused last) while they are on it, else the last person. Never someone only offered
 * (`outside`), who isn't on it. Null when there is no remainder or nobody on the split.
 */
export function restReceiver(draft: SplitDraft, rest: RestField | null, target: string | null): string | null {
	if (rest === null) return null;
	const blank = [...draft.people]
		.reverse()
		.find((personId) => !draft.outside.includes(personId) && !draft[rest][personId]?.trim());
	return blank ?? (target && draft.people.includes(target) ? target : (draft.people.at(-1) ?? null));
}

/** The method a digit key chooses (`Digit1` the first of `SPLIT_METHODS`), or null for any other key. */
export function methodOfKey(code: string): SplitMethod | null {
	const digit = /^Digit([1-7])$/.exec(code);
	return digit ? (SPLIT_METHODS[Number(digit[1]) - 1] ?? null) : null;
}
