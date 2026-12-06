import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { forgetUnusedReads, landingAfterSignIn, type Session, sessionCaller } from "@/lib/session";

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

describe("forgetUnusedReads", () => {
	it("drops every cached read nothing on screen uses, and keeps what is shown", () => {
		const client = new QueryClient();
		client.setQueryData(["users", "list", { page: 1 }], { items: ["the last user's row"] });
		// Shown and settled (idle, not loading): kept because something on screen reads it.
		client.setQueryData(["auth", "session"], null);
		const shown = new QueryObserver(client, {
			queryKey: ["auth", "session"],
			queryFn: async () => null,
			staleTime: Number.POSITIVE_INFINITY,
		});
		const stop = shown.subscribe(() => {});
		expect(client.getQueryState(["auth", "session"])?.fetchStatus).toBe("idle");
		forgetUnusedReads(client);
		expect(client.getQueryData(["users", "list", { page: 1 }])).toBeUndefined();
		expect(client.getQueryCache().find({ queryKey: ["auth", "session"] })).toBeDefined();
		stop();
	});

	it("keeps a read still on its way, which a suspended page waits on (decision 0407)", async () => {
		const client = new QueryClient();
		let answer: (rows: string[]) => void = () => {};
		const read = client.query({
			queryKey: ["users", "list", { page: 2 }],
			queryFn: () => new Promise<string[]>((resolve) => (answer = resolve)),
		});
		forgetUnusedReads(client);
		expect(client.getQueryCache().find({ queryKey: ["users", "list", { page: 2 }] })).toBeDefined();
		answer(["the new page's row"]);
		await expect(read).resolves.toEqual(["the new page's row"]);
	});
});

describe("landingAfterSignIn", () => {
	const user: Session["user"] = {
		id: "u1",
		name: "Ann",
		email: "ann@example.com",
		role: "user",
		twoFactorEnabled: false,
	};

	it("sends whoever may enter the admin there, everyone else to the apps (decision 0396)", () => {
		expect(landingAfterSignIn({ user, permissions: ["test-crud:read"] })).toBe("/admin");
		expect(landingAfterSignIn({ user, permissions: [] })).toBe("/apps");
		expect(landingAfterSignIn({ user, permissions: [], isAnonymous: true })).toBe("/apps");
		expect(landingAfterSignIn(null)).toBe("/apps");
	});

	it("sends an admin who must turn on two-factor to the admin, which asks for it (decision 0126)", () => {
		expect(landingAfterSignIn({ user, permissions: [], twoFactorRequired: true })).toBe("/admin");
	});
});
