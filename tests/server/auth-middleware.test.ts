import { describe, expect, it, vi } from "vitest";
import { ALL_PERMISSIONS, type Permission } from "@/features/rbac/lib/permissions";
import { AppError } from "@/lib/errors";
import type { Session } from "@/lib/session";
import { requireAppsUser } from "@/middleware/apps"; // @apps
import {
	requireAccountOwner,
	requireAdminAccess,
	requireAnyPermission,
	requirePermission,
	requireUser,
	withSession,
} from "@/middleware/auth";
import { requireKharchaUser } from "@/middleware/kharcha"; // @kharcha
import { requireTasklineUser } from "@/middleware/taskline"; // @taskline

// The real lookup asks Better Auth (database + request cookies); tests control its result.
const getServerSession = vi.hoisted(() => vi.fn<() => Promise<Session | null>>());
// Whether the request carried a session cookie (decision 0308): read from Start's request, which Vitest has not.
const cookie = vi.hoisted(() => ({ sent: false }));
vi.mock("@/server/auth/session", () => ({ getServerSession, sentSessionCookie: () => cookie.sent }));

// Calls a middleware's own server step with a given upstream context, capturing what it passes to next().
type ServerStep = (args: {
	next: (options?: { context?: Record<string, unknown> }) => unknown;
	context: Record<string, unknown>;
}) => unknown;

const runServer = async (middleware: { options: { server?: unknown } }, context: Record<string, unknown>) => {
	const next = vi.fn((options?: { context?: Record<string, unknown> }) => ({ passed: options?.context }));
	const server = middleware.options.server as ServerStep;
	const result = await server({ next, context });
	return { next, result };
};

const session = (
	role: "user" | "admin",
	permissions: Permission[] = role === "admin" ? [...ALL_PERMISSIONS] : [],
): Session => ({
	user: { id: "u1", email: "a@example.com", name: "A", role, twoFactorEnabled: false },
	permissions,
});

describe("auth middleware", () => {
	it("withSession passes null for anonymous requests", async () => {
		getServerSession.mockResolvedValue(null);
		const { next } = await runServer(withSession, {});
		expect(next).toHaveBeenCalledWith({ context: { session: null } });
	});

	it("withSession passes the Better Auth session on", async () => {
		getServerSession.mockResolvedValue(session("admin"));
		const { next } = await runServer(withSession, {});
		expect(next).toHaveBeenCalledWith({ context: { session: session("admin") } });
	});

	it("requireUser rejects anonymous calls with UNAUTHORIZED", async () => {
		await expect(runServer(requireUser, { session: null })).rejects.toMatchObject({
			code: "UNAUTHORIZED",
			status: 401,
		});
	});

	it("requireUser: a session cookie that names no session is a session that ended", async () => {
		cookie.sent = true;
		await expect(runServer(requireUser, { session: null })).rejects.toMatchObject({
			code: "UNAUTHORIZED",
			reason: "session-ended",
		});
		// A guest has a session: never "ended", whatever the cookie.
		await expect(runServer(requireUser, { session: { ...session("user"), isAnonymous: true } })).rejects.toMatchObject({
			code: "UNAUTHORIZED",
			reason: undefined,
		});
		cookie.sent = false;
		await expect(runServer(requireUser, { session: null })).rejects.toMatchObject({ reason: undefined });
	});

	it("requireUser passes the user and their permissions on", async () => {
		const editor = session("user", ["test-crud:read"]);
		const { next } = await runServer(requireUser, { session: editor });
		expect(next).toHaveBeenCalledWith({
			context: { user: editor.user, permissions: ["test-crud:read"], twoFactorRequired: false, impersonatedBy: null },
		});
		const pending: Session = { ...session("admin", []), twoFactorRequired: true };
		const { next: nextPending } = await runServer(requireUser, { session: pending });
		expect(nextPending).toHaveBeenCalledWith({
			context: { user: pending.user, permissions: [], twoFactorRequired: true, impersonatedBy: null },
		});
		const viewed: Session = { ...session("user", []), impersonatedBy: "admin-1" };
		const { next: nextViewed } = await runServer(requireUser, { session: viewed });
		expect(nextViewed).toHaveBeenCalledWith({
			context: { user: viewed.user, permissions: [], twoFactorRequired: false, impersonatedBy: "admin-1" },
		});
	});

	it("requireAccountOwner refuses an impersonated session and lets the owner through", async () => {
		// Its own step reads what requireUser passed on.
		const { next } = await runServer(requireAccountOwner, { impersonatedBy: null });
		expect(next).toHaveBeenCalledOnce();
		await expect(runServer(requireAccountOwner, { impersonatedBy: "admin-1" })).rejects.toMatchObject({
			code: "FORBIDDEN",
		});
	});

	it("requirePermission rejects users missing any required permission with FORBIDDEN", async () => {
		const middleware = requirePermission("test-crud:read", "test-crud:delete");
		const run = runServer(middleware, { permissions: ["test-crud:read"] });
		await expect(run).rejects.toBeInstanceOf(AppError);
		await expect(runServer(middleware, { permissions: ["test-crud:read"] })).rejects.toMatchObject({
			code: "FORBIDDEN",
			status: 403,
		});
	});

	it("requirePermission logs one authz.denied line per refusal, naming what was missing", async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
		try {
			const middleware = requirePermission("test-crud:read", "test-crud:delete");
			await expect(
				runServer(middleware, { permissions: ["test-crud:read"], impersonatedBy: "admin-1" }),
			).rejects.toMatchObject({ code: "FORBIDDEN" });
			expect(warn).toHaveBeenCalledOnce();
			expect(JSON.parse(String(warn.mock.calls[0]?.[0]))).toMatchObject({
				level: "warn",
				msg: "authz.denied",
				required: ["test-crud:read", "test-crud:delete"],
				missing: ["test-crud:delete"],
				impersonatedBy: "admin-1",
			});

			warn.mockClear();
			await runServer(middleware, { permissions: ["test-crud:read", "test-crud:delete"] });
			expect(warn).not.toHaveBeenCalled();
		} finally {
			warn.mockRestore();
		}
	});

	it("requirePermission lets users with every required permission through", async () => {
		const middleware = requirePermission("test-crud:read", "test-crud:delete");
		const { next } = await runServer(middleware, { permissions: ["test-crud:delete", "test-crud:read", "users:read"] });
		expect(next).toHaveBeenCalledOnce();
	});

	it("requireAnyPermission lets in a user holding either permission, and logs a refusal (0444)", async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
		try {
			const middleware = requireAnyPermission("test-crud:update", "test-crud:update-own");
			for (const held of [["test-crud:update"], ["test-crud:update-own"]] as const) {
				const { next } = await runServer(middleware, { permissions: [...held] });
				expect(next).toHaveBeenCalledOnce();
			}
			expect(warn).not.toHaveBeenCalled();

			await expect(runServer(middleware, { permissions: ["test-crud:read"] })).rejects.toMatchObject({
				code: "FORBIDDEN",
				status: 403,
			});
			expect(warn).toHaveBeenCalledOnce();
			expect(JSON.parse(String(warn.mock.calls[0]?.[0]))).toMatchObject({
				msg: "authz.denied",
				requiredAny: ["test-crud:update", "test-crud:update-own"],
			});
		} finally {
			warn.mockRestore();
		}
	});

	it("the admin gate needs at least one permission", async () => {
		await expect(runServer(requireAdminAccess, { permissions: [] })).rejects.toMatchObject({
			code: "FORBIDDEN",
		});
		const { next } = await runServer(requireAdminAccess, { permissions: ["users:read"] });
		expect(next).toHaveBeenCalledOnce();
	});

	it("the admin gate asks for two-factor first when the setting holds the user's permissions back", async () => {
		await expect(runServer(requireAdminAccess, { permissions: [], twoFactorRequired: true })).rejects.toMatchObject({
			code: "FORBIDDEN",
			reason: "two-factor-required",
		});
	});

	it("builds the chain: permission requires user requires session", () => {
		expect(requirePermission("roles:read").options).toMatchObject({ middleware: [requireUser] });
		expect(requireAdminAccess.options).toMatchObject({ middleware: [requireUser] });
		expect(requireUser.options).toMatchObject({ middleware: [withSession] });
	});
});

// The products' gates (decision 0412): anyone with a session, guests included; no permission asked.
// Each is its own test in its layer's block, with no suite around them: a project stripped of all three
// has no gate to test, and Vitest fails an empty suite.
// apps:start
it("requireAppsUser refuses no session and passes the id and whether it is a guest", async () => {
	await expect(runServer(requireAppsUser, { session: null })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
	const member = await runServer(requireAppsUser, { session: session("user") });
	expect(member.next).toHaveBeenCalledWith({ context: { appUser: { id: "u1", isGuest: false } } });
	const visitor = await runServer(requireAppsUser, { session: { ...session("user"), isAnonymous: true } });
	expect(visitor.next).toHaveBeenCalledWith({ context: { appUser: { id: "u1", isGuest: true } } });
	expect(requireAppsUser.options).toMatchObject({ middleware: [withSession] });
});
// apps:end
// taskline:start
it("requireTasklineUser refuses no session and passes the caller with their permissions", async () => {
	await expect(runServer(requireTasklineUser, { session: null })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
	const lead = await runServer(requireTasklineUser, { session: session("user", ["taskline:manage"]) });
	expect(lead.next).toHaveBeenCalledWith({
		context: { tasklineUser: { id: "u1", isGuest: false, permissions: ["taskline:manage"] } },
	});
	const visitor = await runServer(requireTasklineUser, { session: { ...session("user"), isAnonymous: true } });
	expect(visitor.next).toHaveBeenCalledWith({
		context: { tasklineUser: { id: "u1", isGuest: true, permissions: [] } },
	});
	expect(requireTasklineUser.options).toMatchObject({ middleware: [withSession] });
});
// taskline:end
// kharcha:start
it("requireKharchaUser refuses no session and passes the caller with their permissions", async () => {
	await expect(runServer(requireKharchaUser, { session: null })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
	const reader = await runServer(requireKharchaUser, { session: session("user", ["kharcha:read"]) });
	expect(reader.next).toHaveBeenCalledWith({
		context: { kharchaUser: { id: "u1", isGuest: false, permissions: ["kharcha:read"] } },
	});
	const visitor = await runServer(requireKharchaUser, { session: { ...session("user"), isAnonymous: true } });
	expect(visitor.next).toHaveBeenCalledWith({
		context: { kharchaUser: { id: "u1", isGuest: true, permissions: [] } },
	});
	expect(requireKharchaUser.options).toMatchObject({ middleware: [withSession] });
});
// kharcha:end
