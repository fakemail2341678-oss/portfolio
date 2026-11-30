import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { createAuthMiddleware } from "better-auth/api";
import { anonymous } from "better-auth/plugins";
import { describe, expect, it, vi } from "vitest";
import { bindVerifyingBrowser, signInVerifyingBrowser } from "@/server/auth/verify-browser";

/**
 * An emailed verification link signs in only the browser that asked for it (decision
 * 0354), on a real Better Auth instance with the anonymous plugin, as src/server/auth/auth.ts
 * wires them. Opened anywhere else, it verifies the address and leaves that browser's
 * session, and a guest's data, where they were.
 */
const ORIGIN = "http://localhost:3000";

function createAuth() {
	const tables: Record<string, Array<Record<string, unknown>>> = {
		user: [],
		session: [],
		account: [],
		verification: [],
	};
	const links = new Map<string, string>();
	const linked = vi.fn(async (_input: { anonymousUser: unknown; newUser: { user: { id: string } } }) => {});
	const auth = betterAuth({
		baseURL: ORIGIN,
		secret: "test-secret-that-is-at-least-32-characters-long",
		database: memoryAdapter(tables),
		emailAndPassword: { enabled: true, requireEmailVerification: true },
		emailVerification: {
			sendOnSignUp: true,
			sendOnSignIn: true,
			autoSignInAfterVerification: false,
			sendVerificationEmail: async ({ user, url }) => {
				links.set(user.email, url);
			},
		},
		rateLimit: { enabled: false },
		hooks: {
			after: createAuthMiddleware(async (ctx) => {
				await bindVerifyingBrowser(ctx, 3600);
				await signInVerifyingBrowser(ctx);
			}),
		},
		plugins: [anonymous({ disableDeleteAnonymousUser: true, onLinkAccount: linked })],
	});
	return { auth, tables, links, linked };
}

/** A browser: its cookies, kept between requests. */
class Browser {
	readonly jar = new Map<string, string>();

	async send(auth: ReturnType<typeof createAuth>["auth"], path: string, body?: object): Promise<Response> {
		const response = await auth.handler(
			new Request(path.startsWith("http") ? path : `${ORIGIN}/api/auth${path}`, {
				method: body ? "POST" : "GET",
				headers: {
					"content-type": "application/json",
					origin: ORIGIN,
					cookie: [...this.jar].map(([name, value]) => `${name}=${value}`).join("; "),
				},
				...(body ? { body: JSON.stringify(body) } : {}),
			}),
		);
		for (const cookie of response.headers.getSetCookie()) {
			const [name = "", value = ""] = (cookie.split(";")[0] ?? "").split(/=(.*)/s);
			if (value === "" || /max-age=0/i.test(cookie)) this.jar.delete(name);
			else this.jar.set(name, value);
		}
		return response;
	}

	/** The signed-in user's address, or null. */
	async who(auth: ReturnType<typeof createAuth>["auth"]): Promise<{ email: string; isAnonymous?: boolean } | null> {
		const response = await this.send(auth, "/get-session");
		const body = (await response.json()) as { user?: { email: string; isAnonymous?: boolean } } | null;
		return body?.user ?? null;
	}
}

const PASSWORD = "a-long-unique-phrase-9";

async function signUp(auth: ReturnType<typeof createAuth>["auth"], browser: Browser, email: string) {
	const response = await browser.send(auth, "/sign-up/email", {
		name: "U",
		email,
		password: PASSWORD,
		callbackURL: "/verify-email",
	});
	expect(response.status).toBe(200);
}

describe("a verification link (decision 0354)", () => {
	it("signs in the browser that signed up, and moves its guest's data", async () => {
		const { auth, links, linked } = createAuth();
		const browser = new Browser();
		await browser.send(auth, "/sign-in/anonymous", {});
		expect((await browser.who(auth))?.isAnonymous).toBe(true);
		await signUp(auth, browser, "owner@example.com");

		const response = await browser.send(auth, links.get("owner@example.com") ?? "");
		expect(response.status).toBe(302);
		expect((await browser.who(auth))?.email).toBe("owner@example.com");
		expect(linked).toHaveBeenCalledOnce();
	});

	it("opened in another browser, verifies the address and leaves that browser's guest alone", async () => {
		const { auth, links, linked, tables } = createAuth();
		await signUp(auth, new Browser(), "attacker@example.com");
		const guest = new Browser();
		await guest.send(auth, "/sign-in/anonymous", {});

		const response = await guest.send(auth, links.get("attacker@example.com") ?? "");
		expect(response.status).toBe(302);
		expect(new URL(response.headers.get("location") ?? "", ORIGIN).searchParams.has("error")).toBe(false);
		expect(tables.user?.find((row) => row.email === "attacker@example.com")?.emailVerified).toBe(true);
		expect((await guest.who(auth))?.isAnonymous).toBe(true);
		expect(linked).not.toHaveBeenCalled();
	});

	it("opened in another browser that is signed in, keeps that browser's own session", async () => {
		const { auth, links, tables } = createAuth();
		const victim = new Browser();
		await signUp(auth, victim, "victim@example.com");
		await victim.send(auth, links.get("victim@example.com") ?? "");
		expect((await victim.who(auth))?.email).toBe("victim@example.com");

		await signUp(auth, new Browser(), "attacker@example.com");
		await victim.send(auth, links.get("attacker@example.com") ?? "");
		expect((await victim.who(auth))?.email).toBe("victim@example.com");
		expect(tables.session?.length).toBe(1);
	});

	it("binds the browser that signs in before verifying, which sends a fresh link", async () => {
		const { auth, links } = createAuth();
		await signUp(auth, new Browser(), "late@example.com");
		links.clear();
		const laptop = new Browser();
		const refused = await laptop.send(auth, "/sign-in/email", { email: "late@example.com", password: PASSWORD });
		expect(refused.status).toBe(403);
		await laptop.send(auth, links.get("late@example.com") ?? "");
		expect((await laptop.who(auth))?.email).toBe("late@example.com");
	});

	it("binds no browser on a wrong password, and signs in no one with an invalid link", async () => {
		const { auth, links } = createAuth();
		await signUp(auth, new Browser(), "user@example.com");
		const stranger = new Browser();
		await stranger.send(auth, "/sign-in/email", { email: "user@example.com", password: "not-the-password-1" });
		await stranger.send(auth, links.get("user@example.com") ?? "");
		expect(await stranger.who(auth)).toBeNull();

		const owner = new Browser();
		await signUp(auth, owner, "other@example.com");
		const broken = new URL(links.get("other@example.com") ?? "");
		broken.searchParams.set("token", "not-a-token");
		await owner.send(auth, broken.href);
		expect(await owner.who(auth)).toBeNull();
	});
});
