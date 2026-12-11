import { addDays, type IsoDate, isIsoDate, weekdayOf } from "@/lib/i18n/date-only";
import { latinDigits } from "@/lib/i18n/intl";
import { required } from "@/lib/validation";
import { projectInputSchema } from "../schema";
import type { TasklineLabel, TasklineMember, TaskPriority } from "../types";

/**
 * Taskline's quick add (decision 0479): one line such as "Fix login @asha #bug due fri p1"
 * read into a task's title, assignee, labels, due date and priority, by rules alone. The
 * new-task dialog shows what it read before it creates anything; the server checks the ids
 * as it checks any create. What doesn't resolve (an `@name` matching no one, or two people)
 * stays in the title and is listed in `unmatched`, so nothing typed is lost.
 */

/** Who and what a line can name: the workspace's active members and the project's labels. */
export type QuickAddNames = {
	members: ReadonlyArray<{ id: string; name: string }>;
	labels: ReadonlyArray<{ id: string; name: string }>;
	/** The workspace's today: "fri" and "in 3 days" count from it. */
	today: IsoDate;
};

export type QuickAddDraft = {
	title: string;
	assigneeId: string | null;
	labelIds: string[];
	dueOn: IsoDate | null;
	priority: TaskPriority | null;
	/** The `@` and `#` words that named no one and nothing (or several), as typed. */
	unmatched: string[];
};

/** What the dialog reads a line against (`getTasklineQuickAdd`), and whether the AI reading is offered. */
export type QuickAddContext = {
	members: Array<Pick<TasklineMember, "id" | "name">>;
	labels: TasklineLabel[];
	today: IsoDate;
	/** A Gemini key is set: "Read with AI" is offered (decision 0378's note goes with it). */
	ai: boolean;
};

/** A draft the AI read from a line, ids checked by the server (`getTasklineTaskDraft`). */
export type TaskDraft = Omit<QuickAddDraft, "unmatched">;

/** The longest line the AI reads: a title and its markers. */
export const QUICK_ADD_MAX = 400;

export const taskDraftInputSchema = projectInputSchema.extend({ text: required({ max: QUICK_ADD_MAX }) });

/** p1 is the most urgent, as in most task apps; the stored scale runs the other way (4 urgent, 1 low). */
const PRIORITY_WORDS: Record<string, TaskPriority> = { p1: 4, p2: 3, p3: 2, p4: 1 };

/** Sunday first, as `weekdayOf` counts; English names and their short forms, then Nepali. */
const WEEKDAYS: ReadonlyArray<ReadonlyArray<string>> = [
	["sunday", "sun", "आइतबार", "आइत"],
	["monday", "mon", "सोमबार", "सोम"],
	["tuesday", "tue", "tues", "मंगलबार", "मङ्गलबार", "मंगल"],
	["wednesday", "wed", "बुधबार", "बुध"],
	["thursday", "thu", "thur", "thurs", "बिहीबार", "बिहिबार", "बिही"],
	["friday", "fri", "शुक्रबार", "शुक्र"],
	["saturday", "sat", "शनिबार", "शनि"],
];

const DAY_WORDS: Record<string, number> = {
	today: 0,
	tod: 0,
	आज: 0,
	tomorrow: 1,
	tmr: 1,
	tom: 1,
	भोलि: 1,
	पर्सि: 2,
};

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** The words that start a due date: "due fri", "म्याद भोलि". */
const DUE_WORDS = new Set(["due", "म्याद"]);

/** A name as one word: lower case, spaces as hyphens ("Asha Rai" is `@asha-rai`). */
export const quickAddWord = (name: string): string => name.trim().toLocaleLowerCase().replace(/\s+/g, "-");

/**
 * The one entry whose name the word names: the whole name first, then a first name, then
 * the start of a name. Two at the same step name no one: the line is ambiguous.
 */
function pick<T extends { name: string }>(entries: ReadonlyArray<T>, word: string): T | null {
	const steps: Array<(name: string) => boolean> = [
		(name) => name === word,
		(name) => name.split("-")[0] === word,
		(name) => name.startsWith(word),
	];
	for (const matches of steps) {
		const found = entries.filter((entry) => matches(quickAddWord(entry.name)));
		if (found.length === 1) return found[0] ?? null;
		if (found.length > 1) return null;
	}
	return null;
}

const weekdayIndex = (word: string): number => WEEKDAYS.findIndex((names) => names.includes(word));

/** The day a month and day name: this year's, or next year's once it has passed. */
function monthDay(month: number, day: number, today: IsoDate): IsoDate | null {
	if (day < 1 || day > 31) return null;
	const year = Number(today.slice(0, 4));
	const iso = (y: number) => `${y}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
	const candidate = iso(year);
	if (!isIsoDate(candidate)) return null;
	return candidate < today ? iso(year + 1) : candidate;
}

const monthIndex = (word: string): number => (word.length >= 3 ? MONTHS.indexOf(word.slice(0, 3)) : -1);

/**
 * A date read from the words after "due": how many words it took and the day, or null.
 * A weekday is the next one from today, today included; "next fri" is the one a week after that.
 */
function readDate(words: ReadonlyArray<string>, today: IsoDate): { taken: number; day: IsoDate } | null {
	const [first = "", second = "", third = ""] = words;
	if (first in DAY_WORDS) return { taken: 1, day: addDays(today, DAY_WORDS[first] ?? 0) };
	if (isIsoDate(first)) return { taken: 1, day: first };
	const weekday = weekdayIndex(first);
	if (weekday >= 0) return { taken: 1, day: addDays(today, (weekday - weekdayOf(today) + 7) % 7) };
	if (first === "next" && weekdayIndex(second) >= 0) {
		return { taken: 2, day: addDays(today, ((weekdayIndex(second) - weekdayOf(today) + 7) % 7) + 7) };
	}
	if (first === "in" && /^\d{1,3}$/.test(second)) {
		const count = Number(second);
		if (/^days?$/.test(third)) return { taken: 3, day: addDays(today, count) };
		if (/^weeks?$/.test(third)) return { taken: 3, day: addDays(today, count * 7) };
	}
	// "dec 20" and "20 dec"
	if (monthIndex(first) >= 0 && /^\d{1,2}$/.test(second)) {
		const day = monthDay(monthIndex(first), Number(second), today);
		if (day) return { taken: 2, day };
	}
	if (/^\d{1,2}$/.test(first) && monthIndex(second) >= 0) {
		const day = monthDay(monthIndex(second), Number(first), today);
		if (day) return { taken: 2, day };
	}
	return null;
}

/**
 * Reads one line. Each kind is read once, at its first match (a second `p2` stays in the
 * title); labels are read until the task's limit. Digits may be Nepali (`p१`).
 */
export function parseQuickAdd(text: string, names: QuickAddNames, labelsMax: number): QuickAddDraft {
	const words = text.trim().split(/\s+/).filter(Boolean);
	const keys = words.map((word) => latinDigits(word).toLocaleLowerCase());
	const kept: string[] = [];
	const unmatched: string[] = [];
	const draft: Omit<QuickAddDraft, "title" | "unmatched"> = {
		assigneeId: null,
		labelIds: [],
		dueOn: null,
		priority: null,
	};
	for (let index = 0; index < words.length; index++) {
		const word = words[index] ?? "";
		const key = keys[index] ?? "";
		if (key.length > 1 && key.startsWith("@") && draft.assigneeId === null) {
			const member = pick(names.members, key.slice(1));
			if (member) {
				draft.assigneeId = member.id;
				continue;
			}
			unmatched.push(word);
		} else if (key.length > 1 && key.startsWith("#") && draft.labelIds.length < labelsMax) {
			const label = pick(names.labels, key.slice(1));
			if (label) {
				// The same label twice is read once.
				if (!draft.labelIds.includes(label.id)) draft.labelIds.push(label.id);
				continue;
			}
			unmatched.push(word);
		} else if (key in PRIORITY_WORDS && draft.priority === null) {
			draft.priority = PRIORITY_WORDS[key] ?? null;
			continue;
		} else if (DUE_WORDS.has(key) && draft.dueOn === null) {
			const date = readDate(keys.slice(index + 1, index + 4), names.today);
			if (date) {
				draft.dueOn = date.day;
				index += date.taken;
				continue;
			}
		}
		kept.push(word);
	}
	return { ...draft, title: kept.join(" "), unmatched };
}

/** The line a draft reads back as: the AI's answer becomes text the person can still edit (and the rules read again). */
export function quickAddLine(
	draft: Pick<QuickAddDraft, "title" | "assigneeId" | "labelIds" | "dueOn" | "priority">,
	names: Pick<QuickAddNames, "members" | "labels">,
): string {
	const member = names.members.find((entry) => entry.id === draft.assigneeId);
	const labels = draft.labelIds.flatMap((id) => names.labels.filter((label) => label.id === id));
	const priority = Object.entries(PRIORITY_WORDS).find(([, value]) => value === draft.priority)?.[0];
	return [
		draft.title.trim(),
		member ? `@${quickAddWord(member.name)}` : null,
		...labels.map((label) => `#${quickAddWord(label.name)}`),
		draft.dueOn ? `due ${draft.dueOn}` : null,
		priority ?? null,
	]
		.filter(Boolean)
		.join(" ");
}
