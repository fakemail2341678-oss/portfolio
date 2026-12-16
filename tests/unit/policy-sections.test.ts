import { describe, expect, it } from "vitest";
import { needsOwnDocument } from "@/lib/http/policy-sections";

/**
 * A browser keeps the first document's Content Security Policy through client-side navigation, so
 * a section with its own policy is entered by a full load (decision 0507).
 */
const SECTIONS: ReadonlyArray<string> = [
	"/app/taskline", // @taskline
	"/app/marquee", // @marquee
	"/app/chaal", // @chaal
	"/app/kharcha", // @kharcha
	"/apps", // @apps
];

describe("needsOwnDocument", () => {
	it("asks for a document when a section is entered from a page outside it", () => {
		for (const section of SECTIONS) {
			expect(needsOwnDocument(section, "/"), section).toBe(true);
			expect(needsOwnDocument(`/ne${section}/deep/page`, "/ne"), section).toBe(true);
			for (const other of SECTIONS.filter((path) => path !== section)) {
				expect(needsOwnDocument(section, other), `${other} to ${section}`).toBe(true);
			}
		}
	});

	it("never asks again inside the section, in either locale", () => {
		for (const section of SECTIONS) {
			expect(needsOwnDocument(`${section}/deep/page`, section), section).toBe(false);
			expect(needsOwnDocument(section, `/ne${section}`), section).toBe(false);
		}
	});

	it("leaves pages without a policy of their own to client-side navigation", () => {
		for (const path of ["/", "/admin/users", "/appsettings"]) {
			for (const from of ["/", "/login", ...SECTIONS]) expect(needsOwnDocument(path, from), path).toBe(false);
		}
	});

	it("never asks on the server, which has no document", () => {
		for (const section of SECTIONS) expect(needsOwnDocument(section, undefined)).toBe(false);
	});

	// marquee:start
	it("gives the player lab, which frames more, a document apart from Marquee's other admin pages", () => {
		expect(needsOwnDocument("/admin/marquee", "/admin")).toBe(true);
		expect(needsOwnDocument("/admin/marquee/player-lab", "/admin/marquee")).toBe(true);
		expect(needsOwnDocument("/admin/marquee/player-lab", "/admin/marquee/player-lab")).toBe(false);
	});
	// marquee:end
});
