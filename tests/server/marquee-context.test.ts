import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@/lib/session";
import { createTestDb } from "../utils/test-db";

/**
 * What every public catalogue function starts from (src/server/marquee/catalog/context.ts,
 * decisions 0234, 0236, 0237, 0239 and 0240): no catalogue without TMDB, a kids' profile under
 * its cap or the admin's, the region, the limits on calls and searches without a session, the
 * banner and the ads switch (Part 9 Task 123).
 */

const env = vi.hoisted(() => ({
	db: null as unknown,
	tmdb: {} as object | null,
	path: "/app/marquee",
	country: undefined as string | undefined,
	profile: null as null | { kids: boolean; cap: string | null; region: string | null; audioLanguage: string | null },
	settings: {
		region: "US",
		kidsCap: "PG",
		banner: { en: "", ne: "" },
		adsEnabled: false,
	},
}));
vi.mock("@/server/db/client", () => ({
	get db() {
		return env.db;
	},
}));
vi.mock("@tanstack/react-start/server", () => ({
	getRequest: () => new Request(`https://app.example.com${env.path}`),
	getRequestIP: () => "203.0.113.7",
	getCookie: () => undefined,
	getRequestHeader: (name: string) => (name === "x-vercel-ip-country" ? env.country : undefined),
}));
vi.mock("@/server/marquee/tmdb/store", () => ({
	get marqueeTmdb() {
		return env.tmdb;
	},
	marqueeCache: {},
	marqueeControls: { settings: async () => env.settings },
}));
vi.mock("@/server/marquee/profiles/service", () => ({
	PROFILE_COOKIE: "marquee_profile",
	browsingProfile: async () => env.profile,
}));

const context = await import("@/server/marquee/catalog/context");

let testDb: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
	testDb = await createTestDb();
	env.db = testDb.db;
}, 60_000);
afterAll(() => testDb.close());
beforeEach(async () => {
	await testDb.reset();
	env.tmdb = {};
	env.path = "/app/marquee";
	env.country = undefined;
	env.profile = null;
	env.settings = { region: "US", kidsCap: "PG", banner: { en: "", ne: "" }, adsEnabled: false };
});

const member: Session = {
	user: { id: "u1", email: "u1@example.com", name: "U1", role: "user", twoFactorEnabled: false },
	permissions: [],
};

describe("marqueeCatalog", () => {
	it("is null while TMDB isn't configured", async () => {
		env.tmdb = null;
		expect(await context.marqueeCatalog(member)).toBeNull();
	});

	it("browses an adult profile uncapped, in the visitor's region or the admin's", async () => {
		env.country = "gb";
		expect(await context.marqueeCatalog(member)).toMatchObject({ region: "GB", cap: null, audioLanguage: null });
		env.country = undefined;
		env.profile = { kids: false, cap: "R", region: "IN", audioLanguage: "hi" };
		expect(await context.marqueeCatalog(member)).toMatchObject({ region: "IN", cap: null, audioLanguage: "hi" });
	});

	it("browses a kids' profile under its own cap, else the admin's", async () => {
		env.profile = { kids: true, cap: "G", region: null, audioLanguage: null };
		expect((await context.marqueeCatalog(member))?.cap).toBe("G");
		env.profile = { kids: true, cap: null, region: null, audioLanguage: null };
		env.settings.kidsCap = "PG-13";
		expect((await context.marqueeCatalog(member))?.cap).toBe("PG-13");
	});

	it("limits direct calls without a session, and never a page load's", async () => {
		for (let call = 0; call < 310; call += 1) await context.marqueeCatalog(null);
		env.path = "/_serverFn/catalog";
		let refused: unknown;
		for (let call = 0; call < 301 && !refused; call += 1) {
			refused = await context.marqueeCatalog(null).then(
				() => undefined,
				(error: unknown) => error,
			);
		}
		expect(refused).toMatchObject({ code: "RATE_LIMITED" });
		await expect(context.marqueeCatalog(member)).resolves.not.toBeNull();
	});

	it("limits a guest's calls as a visitor's, each on its own: anyone can start one", async () => {
		env.path = "/_serverFn/abc";
		const guest = { ...member, user: { ...member.user, id: "g1" }, isAnonymous: true as const };
		let refused: unknown;
		for (let call = 0; call < 301 && !refused; call += 1) {
			refused = await context.marqueeCatalog(guest).then(
				() => undefined,
				(error: unknown) => error,
			);
		}
		expect(refused).toMatchObject({ code: "RATE_LIMITED" });
		await expect(context.marqueeCatalog({ ...guest, user: { ...guest.user, id: "g2" } })).resolves.not.toBeNull();
	});
});

describe("searches", () => {
	it("go ahead until the caller's limit, then are turned away without an error", async () => {
		const until = async (session: Session | null) => {
			let allowed = 0;
			while (allowed < 400 && (await context.withinSearchLimit(session))) allowed += 1;
			return allowed;
		};
		expect(await until(null)).toBe(150);
		// A session's are its own, and limited too: it's the app's one TMDB token.
		expect(await until(member)).toBe(150);
		expect(await context.withinSearchLimit({ ...member, user: { ...member.user, id: "u2" } })).toBe(true);
		// Counting a search for the statistics is limited apart.
		await expect(context.limitSearchNote(member)).resolves.toBeUndefined();
	});
});

describe("the admin's switches", () => {
	it("shows the banner only when its English is set, and reads the ads switch", async () => {
		expect(await context.marqueeBanner()).toBeNull();
		env.settings.banner = { en: "Maintenance tonight", ne: "" };
		expect(await context.marqueeBanner()).toEqual({ en: "Maintenance tonight", ne: "" });
		expect(await context.marqueeAdsEnabled()).toBe(false);
	});

	it("scopes a catalogue read to the locale, region and cap", () => {
		const catalog = { services: {} as never, region: "NP", cap: "PG" };
		expect(context.catalogScope(catalog, "ne")).toEqual({ locale: "ne", region: "NP", cap: "PG" });
	});
});
