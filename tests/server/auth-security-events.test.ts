import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AUDIT_ACTIONS } from "@/features/audit/schema";
import { auditList } from "@/features/audit/search";
import { listAuditEvents } from "@/server/audit/repository";
import {
	NOTICE_EVENTS,
	quietSecurityAction,
	recordSecurityEvent,
	USER_AGENT_LENGTH,
} from "@/server/auth/security-events";
import * as schema from "@/server/db/schema";
import type { Db } from "@/server/db/types";
import { SECURITY_NOTICE_KINDS } from "@/server/email/templates/emails";
import { createTestDb } from "../utils/test-db";

const logged = vi.hoisted(() => [] as Array<{ message: string; fields: Record<string, unknown> }>);
vi.mock("@/server/log", async (original) => ({
	...(await original<typeof import("@/server/log")>()),
	log: (_level: string, message: string, fields: Record<string, unknown> = {}) => logged.push({ message, fields }),
}));

/**
 * The user's own security changes in the audit log (src/server/auth/security-events.ts,
 * decision 0440) against PGlite: each row names the user as actor and target, with the client's
 * IP and browser, and a failed write never fails the change it records.
 */
let env: Awaited<ReturnType<typeof createTestDb>>;
const db = () => env.db;
const USER = { id: "admin-1", email: "admin@example.com" };

beforeAll(async () => {
	env = await createTestDb("admin-1");
	await db().update(schema.user).set({ email: USER.email }).where(eq(schema.user.id, USER.id));
}, 60_000);
afterAll(() => env.close());
beforeEach(async () => {
	await db().delete(schema.auditEvent);
	logged.length = 0;
});

const rows = () => db().select().from(schema.auditEvent);

describe("recordSecurityEvent", () => {
	it("writes the user as actor and target, with the IP the auth route set and the browser", async () => {
		const headers = new Headers({ "x-client-ip": "203.0.113.21", "user-agent": "Firefox/140" });
		await recordSecurityEvent(db(), {
			action: "account.email-change",
			user: USER,
			headers,
			before: { email: "old@example.com" },
			after: { email: USER.email },
		});
		const [row] = await rows();
		expect(row).toMatchObject({
			action: "account.email-change",
			actorId: USER.id,
			actorLabel: USER.email,
			targetType: "user",
			targetId: USER.id,
			targetLabel: USER.email,
			before: { email: "old@example.com" },
			after: { email: USER.email },
			ip: "203.0.113.21",
			userAgent: "Firefox/140",
		});
	});

	it("shows the browser in the log's list", async () => {
		const headers = new Headers({ "user-agent": "Safari/18" });
		await recordSecurityEvent(db(), { action: "account.password-change", user: USER, headers });
		const page = await listAuditEvents(db(), { ...auditList.defaults, pageSize: 50 });
		expect(page.items.map((item) => [item.action, item.userAgent])).toEqual([["account.password-change", "Safari/18"]]);
	});

	it("keeps no more of a user agent than its limit, and none when there is no request", async () => {
		const long = "x".repeat(USER_AGENT_LENGTH + 100);
		await recordSecurityEvent(db(), {
			action: "account.passkey-add",
			user: USER,
			headers: new Headers({ "user-agent": long }),
		});
		await recordSecurityEvent(db(), { action: "account.password-reset", user: USER });
		const byAction = new Map((await rows()).map((row) => [row.action, row]));
		expect(byAction.get("account.passkey-add")?.userAgent).toHaveLength(USER_AGENT_LENGTH);
		expect(byAction.get("account.password-reset")).toMatchObject({ ip: null, userAgent: null });
	});

	it("logs a failed write and resolves, so the change it records stands", async () => {
		const broken = {
			select: () => {
				throw new Error("database down");
			},
		} as unknown as Db;
		await expect(recordSecurityEvent(broken, { action: "account.unlink", user: USER })).resolves.toBeUndefined();
		expect(logged).toEqual([
			expect.objectContaining({
				message: "security event not recorded",
				fields: expect.objectContaining({ action: "account.unlink", userId: USER.id }),
			}),
		]);
	});
});

describe("the events", () => {
	it("give every security notice an account action of the log", () => {
		for (const kind of SECURITY_NOTICE_KINDS) {
			const action = NOTICE_EVENTS[kind].action;
			expect(action.startsWith("account."), kind).toBe(true);
			expect(AUDIT_ACTIONS).toContain(action);
		}
	});

	it("record a password change, which sends no notice, from its endpoint alone", () => {
		expect(quietSecurityAction("/change-password")).toBe("account.password-change");
		expect(quietSecurityAction("/sign-in/email")).toBeNull();
	});
});
