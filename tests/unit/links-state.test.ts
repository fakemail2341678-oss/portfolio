import { describe, expect, it } from "vitest";
import { linkState } from "@/features/apps/links/lib/state";

const NOW = new Date("2026-11-30T12:00:00.000Z");
const account = { isGuest: false };

describe("linkState", () => {
	it("says why a link doesn't redirect, in the redirect's order", () => {
		const live = { blocked: false, active: true, expiresAt: null };
		expect(linkState(live, account, NOW)).toBe("live");
		expect(linkState({ ...live, blocked: true }, { isGuest: true, banned: true }, NOW)).toBe("blocked");
		expect(linkState(live, { isGuest: false, banned: true }, NOW)).toBe("banned");
		expect(linkState(live, { isGuest: true }, NOW)).toBe("guest");
		expect(linkState({ ...live, active: false }, account, NOW)).toBe("paused");
		expect(linkState({ ...live, expiresAt: "2026-11-30T11:59:59.000Z" }, account, NOW)).toBe("expired");
		expect(linkState({ ...live, expiresAt: new Date("2026-12-01T00:00:00.000Z") }, account, NOW)).toBe("live");
	});

	it("gives an unblocked link back its own state, as /admin/links shows it at once", () => {
		const unblocked = { blocked: false, active: false, expiresAt: null };
		expect(linkState(unblocked, account, NOW)).toBe("paused");
	});
});
