import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MAX_PROFILES } from "@/features/marquee/profiles/lib/options";
import type { Session } from "@/lib/session";
import * as schema from "@/server/db/schema";
import * as profileRepo from "@/server/marquee/profiles/repository";
import * as profiles from "@/server/marquee/profiles/service";
import { browsingProfile, resolveViewer } from "@/server/marquee/profiles/service";
import { createTestDb } from "../utils/test-db";

/**
 * Task 67's profiles on PGlite (decision 0240): adding, changing and deleting them, the
 * rules between fields, PIN locks (hashed, rate limited, proven by the cookie), which
 * profile a browser falls back to, kids' profiles that can only switch, and the digest.
 */
let env: Awaited<ReturnType<typeof createTestDb>>;

const sessionOf = (id: string, guest = false): Session => ({
	user: { id, email: `${id}@example.com`, name: id, role: "user", twoFactorEnabled: false },
	permissions: [],
	...(guest ? { isAnonymous: true as const } : {}),
});
const viewer = async (id: string, cookie?: string, guest = false) => ({
	db: env.db,
	viewer: await resolveViewer(env.db, sessionOf(id, guest), cookie, "en"),
});
const fields = (name: string, extra: Partial<profiles.ProfileFields> = {}): profiles.ProfileFields => ({
	name,
	avatar: "moon",
	kids: false,
	cap: null,
	region: null,
	audioLanguage: null,
	autoplay: true,
	...extra,
});

beforeAll(async () => {
	env = await createTestDb();
}, 120_000);
beforeEach(async () => {
	await env.reset();
	for (const id of ["asha", "bina"]) await env.db.insert(schema.user).values({ id, name: id, email: `${id}@x.test` });
	await env.db.insert(schema.user).values({ id: "guest", name: "", email: "guest@x.test", isAnonymous: true });
});
afterAll(async () => {
	await env.close();
});

describe("managing profiles", () => {
	it("adds, changes and deletes profiles, up to the limit, the default staying", async () => {
		const asha = await viewer("asha");
		const kid = await profiles.createProfile(asha, fields("  Kid  ", { kids: true, cap: "G", region: "IN" }));
		expect(kid).toMatchObject({ name: "Kid", avatar: "moon", kids: true, cap: "G", region: "IN", isDefault: false });
		const changed = await profiles.updateProfile(
			asha,
			kid.id,
			fields("Kid", { kids: false, cap: "G", region: "NP", avatar: "unknown", audioLanguage: "ne", autoplay: false }),
		);
		// No cap without kids; a region TMDB doesn't have, or a picture that doesn't exist, is no choice.
		expect(changed).toMatchObject({
			kids: false,
			cap: null,
			region: null,
			avatar: null,
			audioLanguage: "ne",
			autoplay: false,
		});
		for (let at = 2; at < MAX_PROFILES; at += 1) await profiles.createProfile(asha, fields(`P${at}`));
		await expect(profiles.createProfile(asha, fields("One too many"))).rejects.toMatchObject({ code: "CONFLICT" });
		await profiles.deleteProfile(asha, kid.id);
		expect(await profiles.profilesOf(env.db, "asha")).toHaveLength(MAX_PROFILES - 1);
		await expect(profiles.deleteProfile(asha, asha.viewer.profile.id)).rejects.toMatchObject({ code: "BAD_REQUEST" });
	});

	it("finds a create sent again with the browser's id, even at the limit; someone else's id is a conflict (0333)", async () => {
		const asha = await viewer("asha");
		const id = "01968a3e-7c00-7000-8000-000000000001";
		const made = await profiles.createProfile(asha, fields("Sent twice"), id);
		for (let at = 2; at < MAX_PROFILES; at += 1) await profiles.createProfile(asha, fields(`P${at}`));
		// The answer was lost and the same create goes again: the row it made, not "too many".
		await expect(profiles.createProfile(asha, fields("Sent twice"), id)).resolves.toMatchObject({ id: made.id });
		expect(await profileRepo.profilesOf(env.db, "asha")).toHaveLength(MAX_PROFILES);
		await expect(profiles.createProfile(await viewer("bina"), fields("Taken"), id)).rejects.toMatchObject({
			code: "CONFLICT",
		});
	});

	it("never makes the default profile a kids' one", async () => {
		const asha = await viewer("asha");
		const row = await profiles.updateProfile(asha, asha.viewer.profile.id, fields("Asha", { kids: true, cap: "G" }));
		expect(row).toMatchObject({ isDefault: true, kids: false, cap: null });
	});

	it("leaves a kids' profile only switching", async () => {
		const asha = await viewer("asha");
		const kid = await profiles.createProfile(asha, fields("Kid", { kids: true }));
		const asKid = await viewer("asha", profiles.profileCookieValue(kid));
		expect(asKid.viewer.profile).toMatchObject({ id: kid.id, kids: true });
		await expect(profiles.createProfile(asKid, fields("Sneaky"))).rejects.toMatchObject({ code: "FORBIDDEN" });
		await expect(profiles.updateProfile(asKid, kid.id, fields("Kid", { kids: false }))).rejects.toMatchObject({
			code: "FORBIDDEN",
		});
		await expect(profiles.setPin(asKid, kid.id, null)).rejects.toMatchObject({ code: "FORBIDDEN" });
		// Switching to an unlocked profile works: lock yours to keep a kid out.
		expect(await profiles.switchProfile(asKid, asha.viewer.profile.id, undefined)).toBe(asha.viewer.profile.id);
	});

	it("leaves the account's digest to an adult's profile (decision 0355)", async () => {
		const asha = await viewer("asha");
		const kid = await profiles.createProfile(asha, fields("Digest kid", { kids: true }));
		const asKid = await viewer("asha", profiles.profileCookieValue(kid));
		await expect(profiles.setDigest({ ...asKid, isGuest: false }, true)).rejects.toMatchObject({ code: "FORBIDDEN" });
		expect(await profiles.digestOf(env.db, "asha")).toBe(false);
	});

	it("keeps the digest for accounts only", async () => {
		await profiles.setDigest({ ...(await viewer("asha")), isGuest: false }, true);
		expect(await profiles.digestOf(env.db, "asha")).toBe(true);
		await profiles.setDigest({ ...(await viewer("asha")), isGuest: false }, false);
		expect(await profiles.digestOf(env.db, "asha")).toBe(false);
		const guest = await viewer("guest", undefined, true);
		await expect(profiles.setDigest({ ...guest, isGuest: true }, true)).rejects.toMatchObject({ code: "FORBIDDEN" });
	});
});

describe("PIN locks", () => {
	it("hashes the PIN, asks for it to switch, and counts tries", async () => {
		const asha = await viewer("asha");
		const kid = await profiles.createProfile(asha, fields("Kid", { kids: true }));
		const locked = await profiles.setPin(asha, asha.viewer.profile.id, "2468");
		expect(locked.pinHash).toMatch(/^scrypt:[\w-]+:[\w-]+$/);
		expect(locked.pinHash).not.toContain("2468");
		await expect(profiles.setPin(asha, kid.id, "12")).rejects.toMatchObject({ code: "BAD_REQUEST" });

		const asKid = await viewer("asha", profiles.profileCookieValue(kid));
		await expect(profiles.switchProfile(asKid, asha.viewer.profile.id, "0000")).rejects.toMatchObject({
			code: "BAD_REQUEST",
			fieldErrors: { pin: [expect.any(String)] },
		});
		const cookie = await profiles.switchProfile(asKid, asha.viewer.profile.id, "2468");
		expect(cookie.startsWith(`${asha.viewer.profile.id}.`)).toBe(true);
		expect((await viewer("asha", cookie)).viewer.profile.id).toBe(asha.viewer.profile.id);

		// The right PIN gives the tries back, however often it's entered, and no PIN is no try.
		for (let at = 0; at < 6; at += 1) {
			await expect(profiles.switchProfile(asKid, asha.viewer.profile.id, "2468")).resolves.toContain(".");
			await expect(profiles.switchProfile(asKid, asha.viewer.profile.id, undefined)).rejects.toMatchObject({
				code: "BAD_REQUEST",
			});
		}
		// Five wrong ones in 15 minutes, and then not even the right one.
		for (let at = 0; at < 5; at += 1) {
			await expect(profiles.switchProfile(asKid, asha.viewer.profile.id, "1111")).rejects.toMatchObject({
				code: "BAD_REQUEST",
			});
		}
		await expect(profiles.switchProfile(asKid, asha.viewer.profile.id, "2468")).rejects.toMatchObject({
			code: "RATE_LIMITED",
		});
	});

	it("opens a locked profile only with the cookie's proof, and a new PIN ends the old proof", async () => {
		const asha = await viewer("asha");
		const second = await profiles.createProfile(asha, fields("Second"));
		const locked = await profiles.setPin(asha, asha.viewer.profile.id, "2468");
		const proof = profiles.profileCookieValue(locked);
		// Without the proof (the id alone, or someone's guess), the locked default isn't opened: the oldest unlocked one is.
		expect((await viewer("asha", asha.viewer.profile.id)).viewer.profile.id).toBe(second.id);
		expect((await viewer("asha", `${asha.viewer.profile.id}.forged`)).viewer.profile.id).toBe(second.id);
		expect((await viewer("asha")).viewer.profile.id).toBe(second.id);
		expect((await viewer("asha", proof)).viewer.profile.id).toBe(asha.viewer.profile.id);
		expect((await browsingProfile(env.db, sessionOf("asha"), undefined))?.id).toBe(second.id);

		const inside = await viewer("asha", proof);
		await profiles.setPin(inside, asha.viewer.profile.id, "1357");
		expect((await viewer("asha", proof)).viewer.profile.id).toBe(second.id);
	});

	it("changes a locked profile only from inside it", async () => {
		const asha = await viewer("asha");
		const second = await profiles.createProfile(asha, fields("Second"));
		const lockedSecond = await profiles.setPin(asha, second.id, "1234");
		await expect(profiles.updateProfile(asha, second.id, fields("Renamed"))).rejects.toMatchObject({
			code: "FORBIDDEN",
		});
		await expect(profiles.setPin(asha, second.id, null)).rejects.toMatchObject({ code: "FORBIDDEN" });
		const inside = await viewer("asha", profiles.profileCookieValue(lockedSecond));
		await expect(profiles.setPin(inside, second.id, null)).resolves.toMatchObject({ pinHash: null });
	});

	it("keeps one profile without a PIN: locking or deleting the last open one is refused (0244)", async () => {
		const asha = await viewer("asha");
		await expect(profiles.setPin(asha, asha.viewer.profile.id, "2468")).rejects.toMatchObject({ code: "CONFLICT" });
		const second = await profiles.createProfile(asha, fields("Second"));
		const third = await profiles.createProfile(asha, fields("Third"));
		await profiles.setPin(asha, asha.viewer.profile.id, "2468");
		await profiles.setPin(asha, second.id, "1234");
		await expect(profiles.setPin(asha, third.id, "1357")).rejects.toMatchObject({ code: "CONFLICT" });
		// Deleting the last open profile would leave only locked ones; a locked one can go.
		const asThird = await viewer("asha", profiles.profileCookieValue(third));
		await expect(profiles.deleteProfile(asThird, third.id)).rejects.toMatchObject({ code: "CONFLICT" });
		const lockedSecond = await profileRepo.ownedProfile(env.db, "asha", second.id);
		if (!lockedSecond) throw new Error("the second profile is gone");
		const inSecond = await viewer("asha", profiles.profileCookieValue(lockedSecond));
		await expect(profiles.deleteProfile(inSecond, second.id)).resolves.toBeUndefined();
	});

	it("doesn't open a locked default the fallback lands on when every profile is locked (0244)", async () => {
		// Rows from before 0244, or two locks racing: every profile has a PIN and the cookie proves none.
		const asha = await viewer("asha");
		await env.db.update(schema.pdProfile).set({ pinHash: await profiles.hashPin("2468") });
		const atDoor = await viewer("asha");
		expect(atDoor.viewer.profile.id).toBe(asha.viewer.profile.id);
		expect(atDoor.viewer.opened).toBe(false);
		// The catalogue browses as a visitor: no one's progress, no one's region.
		expect(await browsingProfile(env.db, sessionOf("asha"), undefined)).toBeNull();
		// Landing on it isn't being inside it: switching in needs the PIN, and its lock can't be lifted.
		await expect(profiles.switchProfile(atDoor, asha.viewer.profile.id, undefined)).rejects.toMatchObject({
			code: "BAD_REQUEST",
		});
		await expect(profiles.setPin(atDoor, asha.viewer.profile.id, null)).rejects.toMatchObject({ code: "FORBIDDEN" });
		const cookie = await profiles.switchProfile(atDoor, asha.viewer.profile.id, "2468");
		expect((await viewer("asha", cookie)).viewer.opened).toBe(true);
	});
});

describe("which profile a session gets (decision 0412)", () => {
	it("names a first profile after the account, trimmed, or the default name for a nameless guest", async () => {
		await env.db.update(schema.user).set({ name: "  Bina  " }).where(eq(schema.user.id, "bina"));
		const bina = await resolveViewer(
			env.db,
			{ ...sessionOf("bina"), user: { ...sessionOf("bina").user, name: "  Bina  " } },
			undefined,
			"en",
		);
		expect(bina.profile.name).toBe("Bina");
		const guest = await resolveViewer(
			env.db,
			{ ...sessionOf("guest", true), user: { ...sessionOf("guest").user, name: "" } },
			undefined,
			"en",
		);
		expect(guest).toMatchObject({ isGuest: true, profile: { name: "Me" } });
		// In the language of the request that made it.
		await env.db.insert(schema.user).values({ id: "guest-ne", name: "", email: "guest-ne@x.test", isAnonymous: true });
		const nepali = await resolveViewer(
			env.db,
			{ ...sessionOf("guest-ne", true), user: { ...sessionOf("guest-ne").user, name: "" } },
			undefined,
			"ne",
		);
		expect(nepali.profile.name).toBe("म");
	});

	it("says whether the profile is locked and whether the viewer opened it", async () => {
		const asha = await viewer("asha");
		expect(asha.viewer).toMatchObject({ isGuest: false, opened: true, profile: { locked: false, isDefault: true } });
		await profiles.createProfile(asha, fields("Second"));
		const locked = await profiles.setPin(asha, asha.viewer.profile.id, "2468");
		const inside = await viewer("asha", profiles.profileCookieValue(locked));
		expect(inside.viewer).toMatchObject({ opened: true, profile: { id: asha.viewer.profile.id, locked: true } });
	});

	it("browses as nobody without a session or a profile, and as the cookie's profile when it opens one", async () => {
		expect(await browsingProfile(env.db, null, undefined)).toBeNull();
		expect(await browsingProfile(env.db, sessionOf("bina"), undefined)).toBeNull();
		const asha = await viewer("asha");
		const second = await profiles.createProfile(asha, fields("Second"));
		expect((await browsingProfile(env.db, sessionOf("asha"), undefined))?.id).toBe(asha.viewer.profile.id);
		expect((await browsingProfile(env.db, sessionOf("asha"), profiles.profileCookieValue(second)))?.id).toBe(second.id);
	});
});
