import { describe, expect, it } from "vitest";
import { addBsMonths, bsMonthLength, formatBsDate, formatBsMonthYear, fromBs, toBs } from "@/lib/i18n/bikram-sambat";
import { addDays } from "@/lib/i18n/date-only";

describe("Bikram Sambat conversion", () => {
	it("lands the new years on their published Gregorian days", () => {
		expect(toBs("2024-04-13")).toEqual({ year: 2081, month: 1, day: 1 });
		expect(toBs("2026-04-14")).toEqual({ year: 2083, month: 1, day: 1 });
		expect(toBs("2026-04-13")).toEqual({ year: 2082, month: 12, day: 30 });
		// Republic Day: 15 Jestha 2065.
		expect(toBs("2008-05-28")).toEqual({ year: 2065, month: 2, day: 15 });
	});

	it("carries the corrected 2084-2086 rows (the 2026-10 fix)", () => {
		expect(fromBs({ year: 2085, month: 1, day: 1 })).toBe("2028-04-13");
	});

	it("goes there and back for every day of a year", () => {
		for (let day = "2026-01-01"; day < "2027-01-01"; day = addDays(day, 1)) {
			const bs = toBs(day);
			expect(bs, day).not.toBeNull();
			if (bs) expect(fromBs(bs)).toBe(day);
		}
	});

	it("returns null outside the table and for days that don't exist", () => {
		expect(toBs("1900-01-01")).toBeNull();
		expect(toBs("2050-01-01")).toBeNull();
		expect(toBs("not a date")).toBeNull();
		expect(fromBs({ year: 2082, month: 11, day: 31 })).toBeNull();
		expect(fromBs({ year: 2100, month: 1, day: 1 })).toBeNull();
		expect(bsMonthLength(2082, 11)).toBe(30);
		expect(bsMonthLength(2100, 1)).toBeNull();
	});

	it("moves months across a year's end both ways", () => {
		expect(addBsMonths(2083, 12, 1)).toEqual({ year: 2084, month: 1 });
		expect(addBsMonths(2083, 1, -1)).toEqual({ year: 2082, month: 12 });
		expect(addBsMonths(2083, 8, 24)).toEqual({ year: 2085, month: 8 });
	});
});

describe("formatBsDate", () => {
	it("writes each style in Nepali with Devanagari digits", () => {
		expect(formatBsDate("2026-12-11", "full", "ne")).toBe("२०८३ मंसिर २५, शुक्रबार");
		expect(formatBsDate("2026-12-11", "medium", "ne")).toBe("२०८३ मंसिर २५");
		expect(formatBsDate("2026-12-11", "short", "ne")).toBe("८३/८/२५");
	});

	it("writes the English month names Nepal's press uses", () => {
		expect(formatBsDate("2026-12-11", "full", "en")).toBe("Friday, Mangsir 25, 2083");
		expect(formatBsDate("2026-04-14", "medium", "en")).toBe("Baisakh 1, 2083");
		expect(formatBsMonthYear(2083, 8, "en")).toBe("Mangsir 2083");
		expect(formatBsMonthYear(2083, 8, "ne")).toBe("२०८३ मंसिर");
	});

	it("falls back to the Gregorian text outside the table", () => {
		expect(formatBsDate("2050-01-01", "medium", "en")).toBe("Jan 1, 2050");
		expect(formatBsDate("bad", "medium", "en")).toBe("");
	});
});
