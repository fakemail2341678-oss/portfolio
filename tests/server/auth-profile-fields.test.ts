import { describe, expect, it } from "vitest";
import { cleanImage, cleanName, cleanProfile, NAME_MAX } from "@/server/auth/profile-fields";

/**
 * What Better Auth stores of a name and a picture (decision 0355): a name goes into emails
 * to addresses its owner chose, so it can't hold a link, a paragraph or hidden marks.
 */
describe("cleanName", () => {
	it("keeps real names, in both scripts", () => {
		for (const name of ["Asha Gurung", "J. R. R. Tolkien", "O’Neill-Smith", "आशा गुरुङ", "क्षितिज"]) {
			expect(cleanName(name)).toBe(name);
		}
	});

	it("leaves nothing a mail app would make a link", () => {
		expect(cleanName("Claim at https://evil.example/x")).toBe("Claim at evil. example/x");
		expect(cleanName("evil.example")).toBe("evil. example");
		expect(cleanName("www.evil.example")).toBe("www. evil. example");
	});

	it("is one line, without control characters or marks that reorder text, and not long", () => {
		expect(cleanName("  Asha\r\n\r\nYou have won\u0000 ")).toBe("Asha You have won");
		expect(cleanName("Asha‮gnurug")).toBe("Asha gnurug");
		expect(cleanName("x".repeat(500))).toHaveLength(NAME_MAX);
	});
});

describe("cleanImage", () => {
	it("keeps an https address and drops the rest", () => {
		expect(cleanImage("https://lh3.example/photo.jpg")).toBe("https://lh3.example/photo.jpg");
		for (const image of ["http://a.example/x", "javascript:alert(1)", "data:image/png;base64,AA", "not a url"]) {
			expect(cleanImage(image)).toBeNull();
		}
		expect(cleanImage(`https://a.example/${"x".repeat(3000)}`)).toBeNull();
	});
});

describe("cleanProfile", () => {
	it("cleans the name and the picture it is given, and leaves the rest", () => {
		expect(cleanProfile({ name: "a.b", image: "javascript:1", email: "a.b@example.com" })).toEqual({
			name: "a. b",
			image: null,
			email: "a.b@example.com",
		});
		const change: { name?: string; emailVerified: boolean } = { emailVerified: true };
		expect(cleanProfile(change)).toEqual({ emailVerified: true });
	});
});
