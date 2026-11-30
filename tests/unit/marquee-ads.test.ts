import { describe, expect, it } from "vitest";
import { isMarqueeAdPath } from "@/features/marquee/ads/lib/pages";

/** Where Marquee shows ads (decision 0301): the pages a visitor browses, never where they watch or sign in. */
describe("isMarqueeAdPath", () => {
	it("is true on Marquee's browsing pages, in both languages", () => {
		for (const path of [
			"/app/marquee",
			"/app/marquee/",
			"/app/marquee/discover",
			"/app/marquee/search",
			"/app/marquee/movie/550",
			"/app/marquee/tv/1396/credits",
			"/app/marquee/person/287",
			"/app/marquee/library/list",
			"/app/marquee/schedule",
			"/ne/app/marquee",
			"/ne/app/marquee/movie/550",
		]) {
			expect(isMarqueeAdPath(path), path).toBe(true);
		}
	});

	it("is false where they watch, sign in or manage profiles, and outside Marquee", () => {
		for (const path of [
			"/app/marquee/watch/movie/550",
			"/ne/app/marquee/watch/tv/1396",
			"/app/marquee/party/ABC123",
			"/app/marquee/sign-in",
			"/app/marquee/sign-up",
			"/app/marquee/account",
			"/app/marquee/profiles",
			"/admin/marquee",
			"/app/marqueex",
			"/",
			"/ne",
			"/work/x",
			"/app/taskline",
			"/marquee/api/1/movie/550",
		]) {
			expect(isMarqueeAdPath(path), path).toBe(false);
		}
	});
});
