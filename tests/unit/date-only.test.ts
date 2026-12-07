import { describe, expect, it } from "vitest";
import { addDays, addMonths, monthDays } from "@/lib/i18n/date-only";

describe("date-only months", () => {
	it("moves a month across years, both ways", () => {
		expect(addMonths("2026-12", 1)).toBe("2027-01");
		expect(addMonths("2026-01", -1)).toBe("2025-12");
		expect(addMonths("2026-05", -17)).toBe("2024-12");
	});

	it("keeps four-digit years, so a month of an early year is still a date (G39 found it)", () => {
		expect(addMonths("0265-03", 1)).toBe("0265-04");
		expect(monthDays("0265-03")).toEqual({ first: "0265-03-01", last: "0265-03-31" });
		expect(addDays("0265-03-31", 1)).toBe("0265-04-01");
	});

	it("knows each month's last day", () => {
		expect(monthDays("2024-02").last).toBe("2024-02-29");
		expect(monthDays("2026-02").last).toBe("2026-02-28");
	});
});
