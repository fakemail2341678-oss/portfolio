import { describe, expect, it } from "vitest";
import { type Session, sessionCaller } from "@/lib/session";

describe("sessionCaller", () => {
	it("gives a product's services the caller: id, guest or not, permissions (decision 0312)", () => {
		const session: Session = {
			user: { id: "u1", name: "Ann", email: "ann@example.com", role: "user", twoFactorEnabled: false },
			permissions: ["test-crud:read"],
		};
		expect(sessionCaller(session)).toEqual({ id: "u1", isGuest: false, permissions: ["test-crud:read"] });
		expect(sessionCaller({ ...session, permissions: [], isAnonymous: true })).toEqual({
			id: "u1",
			isGuest: true,
			permissions: [],
		});
	});
});
