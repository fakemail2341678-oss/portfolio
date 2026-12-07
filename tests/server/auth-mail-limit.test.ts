import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { BeforeHookContext } from "@/server/auth/hooks";
import { limitMailPerAddress, MAIL_LIMIT, MAIL_LIMIT_TOTAL } from "@/server/auth/mail-limit";
import { rateLimit } from "@/server/db/schema";
import { createTestDb } from "../utils/test-db";

/** How many auth emails one client can have sent to an address in an hour, and all clients together (decisions 0355, 0357). */
const env = await createTestDb();
afterAll(() => env.close());
beforeEach(async () => {
	await env.reset();
	await env.db.delete(rateLimit);
});

const ask = (path: string, body: object, ip = "203.0.113.7") =>
	limitMailPerAddress(
		{ path, body, headers: new Headers({ "x-client-ip": ip }) } as unknown as BeforeHookContext,
		env.db,
	).then(
		() => "ok",
		(error: { body?: { code?: string } }) => error.body?.code ?? "unknown",
	);

describe("limitMailPerAddress", () => {
	it("counts every endpoint that emails the address together, however it is written", async () => {
		const asks = [
			["/sign-up/email", "email"],
			["/request-password-reset", "email"],
			["/send-verification-email", "email"],
			["/email-otp/send-verification-otp", "email"],
			["/change-email", "newEmail"],
		] as const;
		for (let sent = 0; sent < MAIL_LIMIT.max; sent++) {
			const [path, field] = asks[sent % asks.length] ?? asks[0];
			expect(await ask(path, { [field]: sent % 2 ? "Asha@Example.com " : "asha@example.com" })).toBe("ok");
		}
		for (const [path, field] of asks) {
			expect(await ask(path, { [field]: "asha@example.com" })).toBe("TOO_MANY_EMAILS");
		}
		expect(await ask("/request-password-reset", { email: "bikash@example.com" })).toBe("ok");
	});

	it("counts per client: a stranger who spends theirs doesn't stop the owner's reset", async () => {
		for (let sent = 0; sent < MAIL_LIMIT.max; sent++) {
			expect(await ask("/request-password-reset", { email: "asha@example.com" }, "198.51.100.9")).toBe("ok");
		}
		expect(await ask("/request-password-reset", { email: "asha@example.com" }, "198.51.100.9")).toBe("TOO_MANY_EMAILS");
		// Another address of the same IPv6 /64 is the same client.
		for (let sent = 0; sent < MAIL_LIMIT.max; sent++) {
			expect(await ask("/request-password-reset", { email: "asha@example.com" }, `2001:db8:1:2::${sent + 1}`)).toBe(
				"ok",
			);
		}
		expect(await ask("/request-password-reset", { email: "asha@example.com" }, "2001:db8:1:2::ff")).toBe(
			"TOO_MANY_EMAILS",
		);
		expect(await ask("/request-password-reset", { email: "asha@example.com" }, "203.0.113.7")).toBe("ok");
	});

	it("stops every client once the address has been sent its hour's total", async () => {
		const clients = MAIL_LIMIT_TOTAL.max / MAIL_LIMIT.max;
		for (let client = 0; client < clients; client++) {
			for (let sent = 0; sent < MAIL_LIMIT.max; sent++) {
				expect(await ask("/request-password-reset", { email: "asha@example.com" }, `192.0.2.${client}`)).toBe("ok");
			}
		}
		expect(await ask("/request-password-reset", { email: "asha@example.com" }, "192.0.2.200")).toBe("TOO_MANY_EMAILS");
		expect(await ask("/request-password-reset", { email: "bikash@example.com" }, "192.0.2.200")).toBe("ok");
	});

	it("counts nothing else, and keeps no address or client", async () => {
		expect(await ask("/sign-in/email", { email: "asha@example.com" })).toBe("ok");
		expect(await ask("/request-password-reset", { email: 7 })).toBe("ok");
		expect(await env.db.select().from(rateLimit)).toEqual([]);
		await ask("/request-password-reset", { email: "asha@example.com" });
		const keys = (await env.db.select().from(rateLimit)).map((row) => row.key).sort();
		expect(keys).toHaveLength(2);
		for (const key of keys) expect(key).toMatch(/^fn:auth-mail(-all)?:[0-9a-f]{32}$/);
	});
});
