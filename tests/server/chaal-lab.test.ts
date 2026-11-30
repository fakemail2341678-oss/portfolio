import { describe, expect, it, vi } from "vitest";
import { createChaalCache } from "@/server/chaal/lichess/cache";
import { createCounters } from "@/server/chaal/lichess/counters";

/**
 * /admin/chaal/lab (Task 71, `chaal:configure`): how Chaal is set up here, never a token or a
 * key, this instance's Lichess calls, and the public lane's check through the cache (Part 9 Task
 * 123). The store's singletons are stood in for.
 */

const store = vi.hoisted(() => ({
	settings: {
		features: { play: true },
		extraScopes: [] as string[],
		publicCooldownUntil: new Date("2026-11-29T10:00:00Z") as Date | null,
		cacheEpoch: 1,
	},
	vault: { keyId: "k2" } as { keyId: string } | null,
	json: vi.fn(async () => ({ id: "AbCdE", rating: 1840 })),
}));
const counters = createCounters();
const cache = createChaalCache();
vi.mock("@/server/chaal/store", () => ({
	chaalConnectDeps: async () => ({ vault: store.vault }),
	chaalControls: { settings: async () => store.settings },
	chaalLichess: { counters, json: store.json },
	chaalCache: cache,
}));

const { checkPublicLane, labState } = await import("@/server/chaal/admin/lab");

describe("the lab", () => {
	it("says how Chaal is set up, with the key's id and never a secret", async () => {
		counters.record("puzzle-daily", { status: 200, ms: 120 });
		counters.record("puzzle-daily", { status: 429, ms: 80 });
		counters.record("account", { status: 200, ms: 40 });
		const lab = await labState();
		expect(lab.setup).toMatchObject({ tokenKey: true, keyId: "k2" });
		expect(lab.publicCooldownUntil).toBe("2026-11-29T10:00:00.000Z");
		expect(lab.counters).toEqual([
			{ endpoint: "account", calls: 1, errors: 0, rateLimited: 0, avgMs: 40, lastStatus: 200 },
			{ endpoint: "puzzle-daily", calls: 2, errors: 1, rateLimited: 1, avgMs: 100, lastStatus: 429 },
		]);
		expect(JSON.stringify(lab)).not.toMatch(/lio_|secret/i);

		store.vault = null;
		store.settings.publicCooldownUntil = null;
		expect((await labState()).setup).toMatchObject({ tokenKey: false, keyId: null });
		expect((await labState()).publicCooldownUntil).toBeNull();
	});

	it("reads the daily puzzle once through the public lane, then from the cache", async () => {
		let clock = 1_000;
		const now = () => {
			clock += 25;
			return clock;
		};
		expect(await checkPublicLane(now)).toEqual({ puzzleId: "AbCdE", rating: 1840, ms: 25 });
		await checkPublicLane(now);
		expect(store.json).toHaveBeenCalledTimes(1);
		expect(store.json).toHaveBeenCalledWith(
			expect.objectContaining({ lane: "public", endpoint: "puzzle-daily" }),
			expect.anything(),
		);
	});
});
