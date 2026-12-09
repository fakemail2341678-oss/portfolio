import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { devRoutesInProduction } from "@/lib/env/client-schema";
import {
	CLIENT_IP_HEADER,
	clientIpHash,
	clientIpOf,
	clientNetwork,
	withTrustedClientIp,
} from "@/server/auth/client-ip";

const socketIp = vi.hoisted(() => ({ value: "10.0.0.2" as string | undefined }));
vi.mock("@tanstack/react-start/server", () => ({ getRequestIP: () => socketIp.value }));

import { insecureAuthUrl, serverEnv } from "@/server/env";

/** The client's IP for rate limits, self-hosted behind a proxy (decision 0344). */
const env = serverEnv as { TRUSTED_IP_HEADER?: string };

// A local .env may name a proxy header: each test starts with none, as on CI.
beforeEach(() => {
	env.TRUSTED_IP_HEADER = undefined;
});

afterEach(() => {
	env.TRUSTED_IP_HEADER = undefined;
	socketIp.value = "10.0.0.2";
	vi.unstubAllEnvs();
});

const request = (headers: Record<string, string>) => new Request("https://app.example.com/", { headers });

describe("clientIpOf", () => {
	it("takes the socket's address when no proxy header is configured, whatever the client sends", () => {
		expect(clientIpOf(request({ "x-real-ip": "6.6.6.6" }), "10.0.0.2")).toBe("10.0.0.2");
	});

	it("takes the configured proxy header, the last address of several: the one the proxy added (0355)", () => {
		env.TRUSTED_IP_HEADER = "x-real-ip";
		expect(clientIpOf(request({ "x-real-ip": "203.0.113.7" }), "10.0.0.2")).toBe("203.0.113.7");
		env.TRUSTED_IP_HEADER = "cf-connecting-ip";
		expect(clientIpOf(request({ "cf-connecting-ip": " 198.51.100.4" }), "10.0.0.2")).toBe("198.51.100.4");
		env.TRUSTED_IP_HEADER = "x-forwarded-for";
		expect(clientIpOf(request({ "x-forwarded-for": "6.6.6.6, 203.0.113.7" }), "10.0.0.2")).toBe("203.0.113.7");
	});

	it("falls back to the socket's address when the proxy header is missing", () => {
		env.TRUSTED_IP_HEADER = "x-real-ip";
		expect(clientIpOf(request({}), "10.0.0.2")).toBe("10.0.0.2");
	});
});

describe("on Vercel", () => {
	it("trusts only the headers Vercel's edge sets, never the socket", () => {
		vi.stubEnv("VERCEL", "1");
		expect(clientIpOf(request({ "x-vercel-forwarded-for": "203.0.113.9, 10.0.0.1" }), "10.0.0.2")).toBe("203.0.113.9");
		expect(clientIpOf(request({ "x-real-ip": "198.51.100.2" }), "10.0.0.2")).toBe("198.51.100.2");
		expect(clientIpOf(request({}), "10.0.0.2")).toBeUndefined();
	});
});

describe("withTrustedClientIp", () => {
	it("replaces a client-sent IP header with the trusted address", async () => {
		const sent = new Request("https://app.example.com/api/auth/sign-in", {
			method: "POST",
			headers: { [CLIENT_IP_HEADER]: "6.6.6.6", "content-type": "text/plain" },
			body: "hello",
		});
		const copy = withTrustedClientIp(sent);
		expect(copy.headers.get(CLIENT_IP_HEADER)).toBe("10.0.0.2");
		expect(copy.method).toBe("POST");
		expect(await copy.text()).toBe("hello");
	});

	it("drops the header when the address is unknown, and sends no body on a GET", () => {
		socketIp.value = undefined;
		const copy = withTrustedClientIp(request({ [CLIENT_IP_HEADER]: "6.6.6.6" }));
		expect(copy.headers.has(CLIENT_IP_HEADER)).toBe(false);
		expect(copy.body).toBeNull();
	});
});

describe("clientIpHash", () => {
	it("is a keyed hash of the address, the same each time, null without one", () => {
		const hash = clientIpHash("203.0.113.7");
		expect(hash).toMatch(/^[0-9a-f]{32}$/);
		expect(clientIpHash("203.0.113.7")).toBe(hash);
		expect(clientIpHash("203.0.113.8")).not.toBe(hash);
		expect(clientIpHash(undefined)).toBeNull();
	});
});

describe("clientNetwork", () => {
	it("keeps an IPv4 address, also one written as IPv6", () => {
		expect(clientNetwork("203.0.113.7")).toBe("203.0.113.7");
		expect(clientNetwork("::ffff:203.0.113.7")).toBe("203.0.113.7");
		expect(clientNetwork("::ffff:cb00:7107")).toBe("203.0.113.7");
	});

	it("takes an IPv6 address as its /64, so a new address per request is still one client", () => {
		const one = clientNetwork("2001:db8:12:34::1");
		expect(one).toBe("2001:db8:12:34::/64");
		expect(clientNetwork("2001:0DB8:0012:0034:ffff:eeee:dddd:cccc")).toBe(one);
		expect(clientNetwork("2001:db8:12:35::1")).not.toBe(one);
		expect(clientNetwork("fe80::1%eth0")).toBe("fe80:0:0:0::/64");
		expect(clientIpHash("2001:db8:12:34::1")).toBe(clientIpHash("2001:db8:12:34:5:6:7:8"));
	});

	it("leaves what isn't an address as it is", () => {
		expect(clientNetwork("unknown")).toBe("unknown");
	});
});

describe("devRoutesInProduction", () => {
	it("refuses the /dev pages on a Vercel production deploy and in the Docker image", () => {
		expect(devRoutesInProduction({ VITE_DEV_ROUTES: "true", VERCEL_ENV: "production" })).toBe(true);
		expect(devRoutesInProduction({ VITE_DEV_ROUTES: "true", DEPLOY_TARGET: "docker" })).toBe(true);
	});

	it("allows them in the e2e harness's build", () => {
		expect(devRoutesInProduction({ VITE_DEV_ROUTES: "true" })).toBe(false);
		expect(devRoutesInProduction({ VITE_DEV_ROUTES: "false", DEPLOY_TARGET: "docker" })).toBe(false);
	});
});

describe("insecureAuthUrl (a production deploy refuses to start with it, decision 0355)", () => {
	it("is plain http on a real host; localhost may try the image without TLS", () => {
		expect(insecureAuthUrl("http://app.example.com")).toBe(true);
		for (const url of ["https://app.example.com", "http://localhost:3000", "http://127.0.0.1:3000"]) {
			expect(insecureAuthUrl(url), url).toBe(false);
		}
	});
});
