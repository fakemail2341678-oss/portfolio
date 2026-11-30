/** The query client's defaults (src/lib/query.ts, decision 0306): freshness by kind, polls, retries. */
import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors";
import { createQueryClient, FRESH, poll } from "@/lib/query";

const retryOf = () => {
	const retry = createQueryClient().getDefaultOptions().queries?.retry;
	if (typeof retry !== "function") throw new Error("retry is not a function");
	return retry;
};

describe("createQueryClient", () => {
	it("keeps a page's data fresh for a minute, so hydration asks for nothing", () => {
		expect(createQueryClient().getDefaultOptions().queries?.staleTime).toBe(FRESH.page);
		expect(FRESH.page).toBe(60_000);
	});

	it("never tries a refusal again: the server's answer would be the same", () => {
		const retry = retryOf();
		expect(retry(0, new AppError("FORBIDDEN", "no"))).toBe(false);
		expect(retry(0, new AppError("NOT_FOUND", "gone"))).toBe(false);
		expect(retry(0, new AppError("VALIDATION", "bad"))).toBe(false);
	});

	it("tries an unknown failure twice more: a lost answer, a timeout, a 5xx", () => {
		const retry = retryOf();
		for (const error of [
			new TypeError("Failed to fetch"),
			new AppError("INTERNAL", "boom"),
			new AppError("TIMEOUT", "slow"),
		]) {
			expect(retry(0, error)).toBe(true);
			expect(retry(1, error)).toBe(true);
			expect(retry(2, error)).toBe(false);
		}
	});
});

describe("poll", () => {
	it("asks again every interval while visible and on focus", () => {
		expect(poll(10_000)).toMatchObject({
			refetchInterval: 10_000,
			refetchIntervalInBackground: false,
			refetchOnWindowFocus: "always",
		});
	});

	it("holds the server render's answer until the first tick", () => {
		expect(poll(15_000).staleTime).toBe(15_000);
	});
});
