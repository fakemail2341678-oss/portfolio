import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@/lib/session";
import { serverEnv } from "@/server/env";
import { createTestDb } from "../utils/test-db";

/**
 * The watch page's server side outside the catalogue (decisions 0230, 0236, 0238 and 0242): its
 * open writes limited per user or per address, the day key that can't be tied to a person, the
 * frame and connect origins of its CSP, and the services' answers with no catalogue configured
 * (Part 9 Task 123). The pages themselves are marquee-title.test.ts's.
 */

const env = vi.hoisted(() => ({ db: null as unknown, ip: "203.0.113.7" as string | undefined, sources: vi.fn() }));
vi.mock("@/server/db/client", () => ({
	get db() {
		return env.db;
	},
}));
vi.mock("@tanstack/react-start/server", () => ({
	getRequest: () => new Request("https://app.example.com/app/marquee/watch/movie/1"),
	getRequestIP: () => env.ip,
}));
vi.mock("@/server/marquee/tmdb/store", () => ({ marqueeControls: { sources: env.sources } }));

const { failureClient, limitPlayback, viewerDayKey, viewerKind } = await import("@/server/marquee/player/limits");
const { marqueeCspOrigins } = await import("@/server/marquee/player/csp");
const service = await import("@/server/marquee/player/service");

let testDb: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
	testDb = await createTestDb();
	env.db = testDb.db;
}, 60_000);
afterAll(() => testDb.close());
beforeEach(async () => {
	await testDb.reset();
	env.ip = "203.0.113.7";
});

const session = (id: string, isAnonymous = false): Session => ({
	user: { id, email: `${id}@example.com`, name: id, role: "user", twoFactorEnabled: false },
	permissions: [],
	...(isAnonymous ? { isAnonymous: true } : {}),
});

describe("who is watching", () => {
	it("is an account, a guest, or anonymous", () => {
		expect(viewerKind(session("u1"))).toBe("account");
		expect(viewerKind(session("g1", true))).toBe("guest");
		expect(viewerKind(null)).toBe("anonymous");
	});

	it("keys a viewer to one day only, never to their id or address", () => {
		const day = new Date("2026-11-29T10:00:00Z");
		const key = viewerDayKey(session("u1"), day);
		expect(key).toMatch(/^[\w-]{22}$/);
		expect(key).not.toContain("u1");
		expect(viewerDayKey(session("u1"), new Date("2026-11-29T23:59:00Z"))).toBe(key);
		expect(viewerDayKey(session("u1"), new Date("2026-11-30T00:01:00Z"))).not.toBe(key);
		expect(viewerDayKey(session("u2"), day)).not.toBe(key);
		expect(viewerDayKey(null, day)).toMatch(/^[\w-]{22}$/);
		env.ip = undefined;
		expect(viewerDayKey(null, day)).toBeNull();
	});
});

describe("the watch page's limits", () => {
	it("allows five problem reports in ten minutes, then refuses", async () => {
		for (let report = 0; report < 5; report += 1) await limitPlayback(session("u1"), "report");
		await expect(limitPlayback(session("u1"), "report")).rejects.toMatchObject({ code: "RATE_LIMITED" });
		// Another caller has their own count; one without a session is counted by address.
		await expect(limitPlayback(session("u2"), "report")).resolves.toBeUndefined();
		await expect(limitPlayback(null, "report")).resolves.toBeUndefined();
	});

	it("counts ten failures an hour against a source, then only in the rollup", async () => {
		const tag = await failureClient(session("u1"));
		expect(tag).toMatch(/^[\w-]{22}$/);
		expect(tag).not.toContain("u1");
		for (let failure = 1; failure < 10; failure += 1) expect(await failureClient(session("u1"))).toBe(tag);
		expect(await failureClient(session("u1"))).toBeNull();
	});
});

describe("the watch page's CSP", () => {
	it("frames the enabled sources and trailers, and only trailers when the sources can't be read", async () => {
		env.sources.mockResolvedValueOnce([
			{ enabled: true, origins: ["https://player.example.com"], movieTemplate: "", tvTemplate: "" },
		]);
		const origins = await marqueeCspOrigins({ includeDisabled: false });
		expect(origins.embed).toEqual(
			expect.arrayContaining(["https://www.youtube-nocookie.com", "https://player.example.com"]),
		);
		expect(origins.img).toContain("https://i.ytimg.com");

		env.sources.mockRejectedValueOnce(new Error("database down"));
		expect((await marqueeCspOrigins({ includeDisabled: false })).embed).toEqual(["https://www.youtube-nocookie.com"]);
	});

	it("connects to the realtime hosts only with a realtime key, or to the stand-in relay", async () => {
		env.sources.mockResolvedValue([]);
		const settings = serverEnv as { MARQUEE_REALTIME_KEY?: string; MARQUEE_REALTIME_URL?: string };
		const saved = { key: settings.MARQUEE_REALTIME_KEY, url: settings.MARQUEE_REALTIME_URL };
		try {
			settings.MARQUEE_REALTIME_KEY = undefined;
			expect((await marqueeCspOrigins({ includeDisabled: true })).connect).toEqual([]);
			settings.MARQUEE_REALTIME_KEY = "key";
			settings.MARQUEE_REALTIME_URL = undefined;
			expect((await marqueeCspOrigins({ includeDisabled: true })).connect).toContain("wss://main.realtime.ably.net");
			settings.MARQUEE_REALTIME_URL = "http://127.0.0.1:3200/relay";
			expect((await marqueeCspOrigins({ includeDisabled: true })).connect).toEqual(["http://127.0.0.1:3200"]);
		} finally {
			settings.MARQUEE_REALTIME_KEY = saved.key;
			settings.MARQUEE_REALTIME_URL = saved.url;
		}
	});
});

describe("with no catalogue configured", () => {
	const unconfigured = { session: null, catalog: null };

	it("says so on the pages and writes nothing", async () => {
		expect(await service.watchFor(unconfigured, { media: "movie", id: 1 } as never, "en")).toEqual({
			configured: false,
		});
		expect(await service.partyFor(unconfigured, "ABCD", "en")).toEqual({ configured: false });
		await expect(service.recordPlayback(unconfigured, {} as never)).resolves.toBeUndefined();
		expect(await service.reportFor(unconfigured, {} as never)).toEqual({ id: "" });
	});
});
