import { describe, expect, it } from "vitest";
import { GUEST_SCOPE_COOKIE, parseGuestScope } from "@/lib/guests";

/** The guest scope cookie's parser (decision 0236): only a section id starts a scoped guest (0412, G24). */
describe("parseGuestScope", () => {
	it("reads a section id, and nothing else, as the scope", () => {
		expect(GUEST_SCOPE_COOKIE).toBe("guest_scope");
		expect(parseGuestScope("marquee")).toBe("marquee");
		expect(parseGuestScope("a".repeat(20))).toBe("a".repeat(20));
		for (const value of [null, undefined, "", "a".repeat(21), "Marquee", "marquee;", "x marquee", "kharcha1"]) {
			expect(parseGuestScope(value)).toBeNull();
		}
	});
});
