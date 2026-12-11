/**
 * Bikram Sambat (BS), the calendar Nepal lives by, beside the Gregorian formatters of
 * intl.ts (decision 0478). Days stay stored as Gregorian "YYYY-MM-DD"; this module only
 * converts and labels them. The month table comes from `nepali-date-pro-max` (BS 1975–2099,
 * about AD 1918-04-13 to 2043-04-13); outside it every helper returns null or falls back to
 * the Gregorian text, so no date ever fails to render.
 */
import { adToBs, bsToAd, daysInBsMonth } from "nepali-date-pro-max";
import { getLocale, type Locale } from "@/paraglide/runtime.js";
import { type IsoDate, isIsoDate, isoDateInstant } from "./date-only";
import { formatDate } from "./intl";
import { NE_WEEKDAYS, toDevanagariDigits } from "./intl-ne";

/** A day in Bikram Sambat: month 1 is Baisakh, 12 is Chaitra. */
export type BsDate = { year: number; month: number; day: number };

/** The BS months in Nepali, Baisakh first. */
export const NE_BS_MONTHS = [
	"बैशाख",
	"जेठ",
	"असार",
	"साउन",
	"भदौ",
	"असोज",
	"कार्तिक",
	"मंसिर",
	"पौष",
	"माघ",
	"फाल्गुन",
	"चैत",
] as const;

/** The BS months in English, as Nepal's English press spells them. */
export const EN_BS_MONTHS = [
	"Baisakh",
	"Jestha",
	"Asar",
	"Shrawan",
	"Bhadra",
	"Asoj",
	"Kartik",
	"Mangsir",
	"Poush",
	"Magh",
	"Falgun",
	"Chaitra",
] as const;

const EN_WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

const pad = (value: number) => String(value).padStart(2, "0");

/** A Gregorian day ("YYYY-MM-DD") in Bikram Sambat, or null when malformed or out of the table. */
export const toBs = (day: IsoDate): BsDate | null => {
	if (!isIsoDate(day)) return null;
	const [year = 0, month = 0, date = 0] = day.split("-").map(Number);
	try {
		return adToBs(year, month, date);
	} catch {
		return null;
	}
};

/** A Bikram Sambat day as the Gregorian "YYYY-MM-DD", or null when it doesn't exist (Jestha 32 in a 31-day year). */
export const fromBs = ({ year, month, day }: BsDate): IsoDate | null => {
	try {
		const ad = bsToAd(year, month, day);
		return `${ad.year}-${pad(ad.month)}-${pad(ad.day)}`;
	} catch {
		return null;
	}
};

/** How many days a BS month has (29 to 32), or null outside the table. */
export const bsMonthLength = (year: number, month: number): number | null => {
	try {
		return daysInBsMonth(year, month);
	} catch {
		return null;
	}
};

/** A BS month moved by `months` ("2083-12" + 1 is "2084-01"), as a year and a month. */
export const addBsMonths = (year: number, month: number, months: number): { year: number; month: number } => {
	const index = year * 12 + (month - 1) + months;
	return { year: Math.floor(index / 12), month: (index % 12) + 1 };
};

/** A BS month and year: "२०८३ मंसिर" / "Mangsir 2083" (the Nepali year first, as CLDR ne writes months). */
export const formatBsMonthYear = (year: number, month: number, locale: Locale = getLocale()): string =>
	locale === "ne"
		? toDevanagariDigits(`${year} ${NE_BS_MONTHS[month - 1] ?? ""}`)
		: `${EN_BS_MONTHS[month - 1] ?? ""} ${year}`;

/** The styles formatBsDate takes, as formatDate's `dateStyle`. */
export type BsDateStyle = "full" | "long" | "medium" | "short";

/**
 * A Gregorian day ("YYYY-MM-DD") written in Bikram Sambat: "२०८३ मंसिर २५, बिहिबार" (full),
 * "२०८३ मंसिर २५" (long, medium), "८३/८/२५" (short); in English "Thursday, Mangsir 25, 2083".
 * A day is a calendar day, so no time zone applies; outside the table the Gregorian text.
 */
export const formatBsDate = (day: IsoDate, style: BsDateStyle = "medium", locale: Locale = getLocale()): string => {
	const bs = toBs(day);
	if (!bs) return isIsoDate(day) ? formatDate(isoDateInstant(day), { dateStyle: style, timeZone: "UTC" }, locale) : "";
	const weekday = isoDateInstant(day).getUTCDay();
	if (locale === "ne") {
		const month = NE_BS_MONTHS[bs.month - 1] ?? "";
		const text = {
			full: `${bs.year} ${month} ${bs.day}, ${NE_WEEKDAYS[weekday]}`,
			long: `${bs.year} ${month} ${bs.day}`,
			medium: `${bs.year} ${month} ${bs.day}`,
			short: `${String(bs.year).slice(-2)}/${bs.month}/${bs.day}`,
		}[style];
		return toDevanagariDigits(text);
	}
	const month = EN_BS_MONTHS[bs.month - 1] ?? "";
	return {
		full: `${EN_WEEKDAYS[weekday]}, ${month} ${bs.day}, ${bs.year}`,
		long: `${month} ${bs.day}, ${bs.year}`,
		medium: `${month} ${bs.day}, ${bs.year}`,
		short: `${bs.year}/${bs.month}/${bs.day}`,
	}[style];
};
