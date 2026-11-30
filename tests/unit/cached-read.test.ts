import { describe, expect, it, vi } from "vitest";
import { cachedRead } from "@/server/cache/cached-read";

/** The read-through Marquee's and Chaal's controls share (decision 0312). */
describe("cachedRead", () => {
	it("loads once per window, and callers within it share the value", async () => {
		let time = 0;
		const load = vi.fn(async () => time);
		const read = cachedRead(load, 1_000, () => time);
		expect(await Promise.all([read(), read()])).toEqual([0, 0]);
		time = 999;
		expect(await read()).toBe(0);
		time = 1_000;
		expect(await read()).toBe(1_000);
		expect(load).toHaveBeenCalledTimes(2);
	});

	it("reads again after clear()", async () => {
		const load = vi.fn(async () => "row");
		const read = cachedRead(load, 60_000, () => 0);
		await read();
		read.clear();
		await read();
		expect(load).toHaveBeenCalledTimes(2);
	});

	it("keeps no failure: the next caller tries again", async () => {
		const load = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new Error("down")).mockResolvedValue("up");
		const read = cachedRead(load, 60_000, () => 0);
		await expect(read()).rejects.toThrow("down");
		expect(await read()).toBe("up");
	});
});
