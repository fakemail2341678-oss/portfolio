import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { BeforeHookContext } from "@/server/auth/hooks";
import { limitMailPerAddress, MAIL_LIMIT } from "@/server/auth/mail-limit";
import { rateLimit } from "@/server/db/schema";
import { createTestDb } from "../utils/test-db";

/** How many auth emails one address gets in an hour, whoever asks (decision 0355). */
const env = await createTestDb();
afterAll(() => env.close());
beforeEach(async () => {
	await env.reset();
	await env.db.delete(rateLimit);
});

const ask = (path: string, body: object) =>
	limitMailPerAddress({ path, body } as unknown as BeforeHookContext, env.db).then(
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

	it("counts nothing else, and keeps no address", async () => {
		expect(await ask("/sign-in/email", { email: "asha@example.com" })).toBe("ok");
		expect(await ask("/request-password-reset", { email: 7 })).toBe("ok");
		expect(await env.db.select().from(rateLimit)).toEqual([]);
		await ask("/request-password-reset", { email: "asha@example.com" });
		const [row] = await env.db.select().from(rateLimit);
		expect(row?.key).toMatch(/^fn:auth-mail:[0-9a-f]{32}$/);
	});
});
