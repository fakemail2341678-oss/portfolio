import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { mintAblyToken, publishAbly } from "@/server/realtime/ably";

const part = (token: string, index: number) =>
	JSON.parse(Buffer.from(token.split(".")[index] ?? "", "base64url").toString()) as Record<string, unknown>;

/** The realtime service without its SDK (decisions 0243 and 0383): Taskline's live boards and Marquee's parties. */
describe("mintAblyToken", () => {
	it("signs a JWT with the key's secret, names the key, and never carries the secret", () => {
		const token = mintAblyToken(
			"app.key:top-secret",
			{ capability: { "taskline-project:p1": ["subscribe"] }, ttlS: 3_600 },
			1_000_000,
		);
		const [head, body, signature] = token.split(".");
		expect(part(token, 0)).toEqual({ typ: "JWT", alg: "HS256", kid: "app.key" });
		expect(part(token, 1)).toEqual({
			iat: 1000,
			exp: 1000 + 3_600,
			"x-ably-capability": JSON.stringify({ "taskline-project:p1": ["subscribe"] }),
		});
		expect(signature).toBe(createHmac("sha256", "top-secret").update(`${head}.${body}`).digest("base64url"));
		expect(token).not.toContain("top-secret");
	});

	it("names the client only when given one", () => {
		const token = mintAblyToken("app.key:s", { capability: {}, clientId: "m1", ttlS: 60 });
		expect(part(token, 1)["x-ably-clientId"]).toBe("m1");
	});
});

describe("publishAbly", () => {
	it("posts the message to the channel over the REST API, with the key in Basic auth", async () => {
		const fetcher = vi.fn<typeof fetch>(async () => new Response("{}", { status: 201 }));
		await expect(publishAbly("app.key:secret", "taskline-project:p1", { name: "changed" }, fetcher)).resolves.toBe(
			true,
		);
		const [url, init] = fetcher.mock.calls[0] ?? [];
		expect(String(url)).toBe("https://main.realtime.ably.net/channels/taskline-project%3Ap1/messages");
		expect(init?.method).toBe("POST");
		expect(new Headers(init?.headers).get("authorization")).toBe(
			`Basic ${Buffer.from("app.key:secret").toString("base64")}`,
		);
		expect(JSON.parse(String(init?.body))).toEqual({ name: "changed" });
	});

	it("says false when the service refuses (a wrong key), and sends it once", async () => {
		const fetcher = vi.fn<typeof fetch>(async () => new Response("{}", { status: 401 }));
		await expect(publishAbly("app.key:wrong", "c", { name: "changed" }, fetcher)).resolves.toBe(false);
		expect(fetcher).toHaveBeenCalledTimes(1);
	});
});
