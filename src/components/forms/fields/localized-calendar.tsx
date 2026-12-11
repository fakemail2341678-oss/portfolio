import type { ComponentProps } from "react";
import { type DateLib, defaultDateLib } from "react-day-picker";
import { Calendar } from "@/components/ui/calendar";
import {
	addBsMonths,
	type BsDate,
	bsMonthLength,
	formatBsDate,
	formatBsMonthYear,
	fromBs,
	toBs,
} from "@/lib/i18n/bikram-sambat";
import { fromIsoDate, toIsoDate } from "@/lib/i18n/date-only";
import { formatDate, formatMonthYear, formatNumber, formatWeekdayShort } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";

type BsMonth = { year: number; month: number };

/** A local calendar Date in BS, or null outside the table (the Gregorian functions take over there). */
const bsOf = (date: Date): BsDate | null => toBs(toIsoDate(date));

/** A BS day as a local Date at midnight, the day clamped to the month's length; null outside the table. */
const localOf = ({ year, month }: BsMonth, day: number): Date | null => {
	const length = bsMonthLength(year, month);
	if (length === null) return null;
	const iso = fromBs({ year, month, day: Math.min(Math.max(day, 1), length) });
	return iso ? (fromIsoDate(iso) ?? null) : null;
};

const monthIndex = ({ year, month }: BsMonth) => year * 12 + month - 1;

/**
 * react-day-picker's date functions with months and years in Bikram Sambat (decision 0478):
 * the grid, its navigation and "outside" days follow BS months, while days stay plain
 * Gregorian Dates, so selection, `disabled` and the stored "YYYY-MM-DD" don't change. Weeks
 * are still Sunday to Saturday. A date the table doesn't cover falls back to the Gregorian
 * function, so the calendar keeps working past BS 2099.
 */
const bsDateLib = (base: DateLib): Partial<DateLib> => {
	/** Moves `date` by whole BS months, keeping its day where the month is long enough. */
	const moveMonths = (date: Date, months: number) => {
		const bs = bsOf(date);
		return (bs && localOf(addBsMonths(bs.year, bs.month, months), bs.day)) ?? base.addMonths(date, months);
	};
	const startOfMonth = (date: Date) => {
		const bs = bsOf(date);
		return (bs && localOf(bs, 1)) ?? base.startOfMonth(date);
	};
	const endOfMonth = (date: Date) => {
		const bs = bsOf(date);
		return (bs && localOf(bs, 32)) ?? base.endOfMonth(date);
	};
	const startOfYear = (date: Date) => {
		const bs = bsOf(date);
		return (bs && localOf({ year: bs.year, month: 1 }, 1)) ?? base.startOfYear(date);
	};
	const endOfYear = (date: Date) => {
		const bs = bsOf(date);
		return (bs && localOf({ year: bs.year, month: 12 }, 32)) ?? base.endOfYear(date);
	};
	const sameMonth = (left: Date, right: Date) => {
		const a = bsOf(left);
		const b = bsOf(right);
		return a && b ? a.year === b.year && a.month === b.month : base.isSameMonth(left, right);
	};
	const sameYear = (left: Date, right: Date) => {
		const a = bsOf(left);
		const b = bsOf(right);
		return a && b ? a.year === b.year : base.isSameYear(left, right);
	};
	return {
		startOfMonth,
		endOfMonth,
		startOfYear,
		endOfYear,
		addMonths: moveMonths,
		addYears: (date, years) => moveMonths(date, years * 12),
		isSameMonth: sameMonth,
		isSameYear: sameYear,
		getMonth: (date) => {
			const bs = bsOf(date);
			return bs ? bs.month - 1 : base.getMonth(date);
		},
		getYear: (date) => bsOf(date)?.year ?? base.getYear(date),
		setMonth: (date, month) => {
			const bs = bsOf(date);
			return (bs && localOf({ year: bs.year, month: month + 1 }, bs.day)) ?? base.setMonth(date, month);
		},
		setYear: (date, year) => {
			const bs = bsOf(date);
			return (bs && localOf({ year, month: bs.month }, bs.day)) ?? base.setYear(date, year);
		},
		differenceInCalendarMonths: (left, right) => {
			const a = bsOf(left);
			const b = bsOf(right);
			return a && b ? monthIndex(a) - monthIndex(b) : base.differenceInCalendarMonths(left, right);
		},
		eachMonthOfInterval: ({ start, end }) => {
			const months: Date[] = [];
			for (let month = startOfMonth(new Date(start)); month <= new Date(end); month = moveMonths(month, 1)) {
				months.push(month);
			}
			return months;
		},
		eachYearOfInterval: ({ start, end }) => {
			const years: Date[] = [];
			for (let year = startOfYear(new Date(start)); year <= new Date(end); year = moveMonths(year, 12)) {
				years.push(year);
			}
			return years;
		},
	};
};

/** The overrides, built once: they hold no locale and no state. */
const BS_DATE_LIB = bsDateLib(defaultDateLib);

/** The caption of a BS month: its first day's BS year and month. */
const bsCaption = (month: Date) => {
	const bs = bsOf(month);
	return bs ? formatBsMonthYear(bs.year, bs.month) : formatMonthYear(month);
};

/**
 * shadcn Calendar (react-day-picker) speaking the app's language: captions,
 * weekday names, day numbers (Devanagari in Nepali) and the accessible labels of
 * navigation buttons and day cells all come from src/lib/i18n, which works
 * without ICU `ne` data (see intl-ne.ts). Weeks start on Sunday, as in Nepal.
 * In Nepali the grid is Bikram Sambat (bikram-sambat.ts): BS months, BS day numbers,
 * and each day's label gives the Gregorian date beside the BS one.
 */
export function LocalizedCalendar(props: ComponentProps<typeof Calendar>) {
	const locale = getLocale();
	const bs = locale === "ne";
	return (
		<Calendar
			weekStartsOn={0}
			{...(bs ? { dateLib: BS_DATE_LIB } : {})}
			formatters={{
				formatCaption: (month) => (bs ? bsCaption(month) : formatMonthYear(month, locale)),
				formatWeekdayName: (day) => formatWeekdayShort(day, locale),
				formatDay: (day) =>
					formatNumber((bs ? bsOf(day)?.day : undefined) ?? day.getDate(), { useGrouping: false }, locale),
			}}
			labels={{
				labelPrevious: () => m.calendar_previous(),
				labelNext: () => m.calendar_next(),
				labelDayButton: (day) => {
					const gregorian = formatDate(
						new Date(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate(), 12)),
						{ dateStyle: "full" },
						locale,
					);
					return bs && bsOf(day) ? `${formatBsDate(toIsoDate(day), "full", locale)} (${gregorian})` : gregorian;
				},
			}}
			{...props}
		/>
	);
}
