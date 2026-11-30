import { describe, expect, it } from "vitest";
import { clockZone, HOME, minutesBehindHome, skyAt, sunTimes } from "@/features/portfolio/lib/daylight";
import { fitEm, fitEmOfWords, widthUnits } from "@/features/portfolio/lib/fit";

describe("daylight", () => {
	/** "HH:MM" in Kathmandu for an instant. */
	const local = (time: number) => {
		const minutes = Math.round((time / 60_000 + HOME.utcOffsetMinutes) % 1440);
		return minutes;
	};
	const clock = (hh: number, mm: number) => hh * 60 + mm;

	it("puts sunrise and sunset within two minutes of the published times for Kathmandu", () => {
		// NOAA / timeanddate.com for Kathmandu (27.72° N, 85.32° E), local time.
		const published: ReadonlyArray<readonly [string, number, number]> = [
			["2026-10-23", clock(6, 8), clock(17, 27)],
			["2026-06-21", clock(5, 9), clock(19, 2)],
			["2026-12-21", clock(6, 50), clock(17, 13)],
		];
		for (const [day, sunrise, sunset] of published) {
			const times = sunTimes(Date.parse(`${day}T12:00:00+05:45`));
			expect(Math.abs(local(times.sunrise) - sunrise)).toBeLessThanOrEqual(2);
			expect(Math.abs(local(times.sunset) - sunset)).toBeLessThanOrEqual(2);
		}
	});

	it("tells the phases of the day apart, with alpenglow at first and last light", () => {
		const at = (time: string) => skyAt(Date.parse(`2026-10-23T${time}:00+05:45`));
		expect(at("05:30")).toMatchObject({ phase: "night", alpenglow: false, sun: null });
		expect(at("06:15")).toMatchObject({ phase: "dawn", alpenglow: true });
		expect(at("06:15").sun?.x).toBeGreaterThan(80);
		// At noon the sun is behind someone looking north at the range.
		expect(at("12:00")).toMatchObject({ phase: "day", alpenglow: false, sun: null });
		expect(at("17:15")).toMatchObject({ phase: "dusk", alpenglow: true });
		expect(at("17:15").sun?.x).toBeLessThan(20);
		expect(at("23:00").phase).toBe("night");
	});

	it("knows how far the visitor's clock is from Kathmandu's", () => {
		expect(minutesBehindHome(60)).toBe(285);
		expect(minutesBehindHome(345)).toBe(0);
		expect(minutesBehindHome(600)).toBe(-255);
	});

	it("measures from the profile's own zone on the day: Berlin keeps summer time until 25 October 2026", () => {
		expect(minutesBehindHome(0, "Europe/Berlin", Date.parse("2026-10-23T00:27:00Z"))).toBe(120);
		expect(minutesBehindHome(0, "Europe/Berlin", Date.parse("2026-12-01T00:00:00Z"))).toBe(60);
		expect(clockZone("Europe/Berlin")).toBe("Europe/Berlin");
		// A profile written before 0358 holds a label, not a zone: the clock stays Kathmandu's.
		expect(clockZone("NPT · UTC+5:45")).toBe(HOME.timeZone);
	});
});

describe("fit", () => {
	it("counts Devanagari by what takes width: vowel signs above add nothing, half forms half", () => {
		expect(widthUnits("Ana")).toBe(3);
		expect(widthUnits("आरव")).toBe(3);
		// श ् र े: a half श, a full र, a sign above it.
		expect(widthUnits("श्रे")).toBe(1.5);
	});

	it("estimates wide enough that a name never overflows, and the widest word for phones", () => {
		expect(fitEm("आरव श्रेष्ठ")).toBeGreaterThan(3.92);
		expect(fitEmOfWords("Aarav Shrestha")).toBe(fitEm("Shrestha"));
	});

	it("fits Latin within a few percent of its width in Eczar 700, measured in Chrome", () => {
		// Rendered widths in em at hm-name's tracking (the space is FittedName's 0.24em margin).
		const measured = { "Aarav Shrestha": 6.925, Shrestha: 4.024, "hello@example.com": 9.122, "Li Wei": 2.702 };
		for (const [text, width] of Object.entries(measured)) {
			expect(fitEm(text)).toBeGreaterThanOrEqual(width);
			expect(fitEm(text)).toBeLessThanOrEqual(width * 1.1);
		}
		expect(fitEm("Aarav Shrestha") / measured["Aarav Shrestha"]).toBeLessThan(1.03);
		// An accent adds nothing; an unknown letter counts as an average one.
		expect(fitEm("Zoë")).toBe(fitEm("Zoe"));
		expect(fitEm("Ω")).toBe(0.6);
	});
});
