import { describe, expect, it } from "vitest";
import { isReleased, releaseToday } from "@/server/marquee/catalog/playable";
import { mapDetails } from "@/server/marquee/tmdb/mappers";

/** Marquee's release rule (Task 77): a title is out on its date, never before, never without one. */
describe("isReleased", () => {
	const today = "2026-12-14";

	it("counts a title out on its release day and after it", () => {
		expect(isReleased({ releaseDate: "2026-12-14" }, today)).toBe(true);
		expect(isReleased({ releaseDate: "1999-03-31" }, today)).toBe(true);
	});

	it("holds back a title out tomorrow or later", () => {
		expect(isReleased({ releaseDate: "2026-12-15" }, today)).toBe(false);
		expect(isReleased({ releaseDate: "2027-12-18" }, today)).toBe(false);
	});

	it("holds back a title with no date", () => {
		expect(isReleased({ releaseDate: null }, today)).toBe(false);
	});

	it("reads a show by its first air date and a movie by its release date", () => {
		const show = (first_air_date: string) => mapDetails("tv", { id: 1, name: "A show", first_air_date }, "US");
		expect(isReleased(show("2026-12-14"), today)).toBe(true);
		expect(isReleased(show("2026-12-31"), today)).toBe(false);
		const film = mapDetails("movie", { id: 2, title: "A film", release_date: "2026-12-18" }, "US");
		expect(isReleased(film, today)).toBe(false);
		expect(isReleased(film, "2026-12-18")).toBe(true);
	});

	it("takes today in UTC", () => {
		// 20:00 UTC is already the 15th in Kathmandu, still the 14th for the rule.
		expect(releaseToday(new Date("2026-12-14T20:00:00Z"))).toBe("2026-12-14");
		expect(releaseToday(new Date("2026-12-15T00:00:00Z"))).toBe("2026-12-15");
	});
});
