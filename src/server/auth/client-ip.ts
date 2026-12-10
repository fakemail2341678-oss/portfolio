import "@tanstack/react-start/server-only";
import { createHmac } from "node:crypto";
import { isIPv6 } from "node:net";
import { getRequestIP } from "@tanstack/react-start/server";
import { serverEnv } from "@/server/env";

/** The only header Better Auth trusts for the client IP (advanced.ipAddress in auth.ts). */
export const CLIENT_IP_HEADER = "x-client-ip";

// learn:start trusted
/**
 * Rate limiting needs a client IP it can trust. A raw request has none, and
 * trusting a client-supplied X-Forwarded-For would let attackers spoof their way
 * around the limits, or share one bucket and lock everyone out.
 *
 * - On Vercel, x-vercel-forwarded-for / x-real-ip are set by Vercel's edge and
 *   can't be forged by the client.
 * - Self-hosted behind a reverse proxy, the header named by TRUSTED_IP_HEADER, which
 *   the proxy sets (Coolify's Traefik: x-real-ip; decision 0344). Only set it when every
 *   request reaches the app through that proxy, or a client could send the header itself.
 *   Of several addresses the last counts: a proxy adds its own at the end, after whatever
 *   the client sent (decision 0355).
 * - Otherwise the TCP socket address.
 */
export const trustedClientIp = (request: Request): string | undefined =>
	clientIpOf(request, process.env.VERCEL ? undefined : (getRequestIP() ?? undefined));

/**
 * The same rule where the caller brings the socket's address itself: a Nitro route
 * (src/server/http/api-route.ts) runs outside Start, whose `getRequestIP` has no request there.
 */
export const clientIpOf = (request: Request, socketIp: string | undefined): string | undefined => {
	if (process.env.VERCEL) {
		const forwarded = request.headers.get("x-vercel-forwarded-for") ?? request.headers.get("x-real-ip");
		return forwarded?.split(",")[0]?.trim() || undefined;
	}
	const proxyHeader = serverEnv.TRUSTED_IP_HEADER;
	if (proxyHeader) return request.headers.get(proxyHeader)?.split(",").at(-1)?.trim() || socketIp;
	return socketIp;
};
// learn:end trusted

/** The eight groups of an IPv6 address, or null when it isn't one. */
function ipv6Groups(ip: string): string[] | null {
	const [address = ""] = ip.toLowerCase().split("%");
	if (isIPv6(address) === false) return null;
	// The last two groups of an address may be written as an IPv4 one.
	const tail = /^(.*:)(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(address);
	const hex = (high: string | undefined, low: string | undefined) => (Number(high) * 256 + Number(low)).toString(16);
	const plain = tail ? `${tail[1]}${hex(tail[2], tail[3])}:${hex(tail[4], tail[5])}` : address;
	const [left = "", right] = plain.split("::");
	const head = left ? left.split(":") : [];
	if (right === undefined) return head;
	const rest = right ? right.split(":") : [];
	return [...head, ...Array<string>(8 - head.length - rest.length).fill("0"), ...rest];
}

/**
 * Who an address counts as in a rate limit (decision 0355): an IPv4 address is one client,
 * and an IPv6 one counts as its /64, the block a single connection is given. Counting each
 * IPv6 address on its own would let one machine use a new one per request. Better Auth's
 * own limits do the same.
 */
export function clientNetwork(ip: string): string {
	const groups = ipv6Groups(ip);
	if (!groups) return ip;
	const value = groups.map((group) => Number.parseInt(group, 16));
	// An IPv4 address written as IPv6 (::ffff:203.0.113.7), as a dual-stack socket reports it.
	if (value.slice(0, 5).every((group) => group === 0) && value[5] === 0xffff) {
		const [high = 0, low = 0] = value.slice(6);
		return [high >> 8, high & 255, low >> 8, low & 255].join(".");
	}
	return `${value
		.slice(0, 4)
		.map((group) => group.toString(16))
		.join(":")}::/64`;
}

/** Copy of the request whose CLIENT_IP_HEADER is set by us, never by the client. */
export const withTrustedClientIp = (request: Request): Request => {
	const headers = new Headers(request.headers);
	headers.delete(CLIENT_IP_HEADER);
	const ip = trustedClientIp(request);
	if (ip) headers.set(CLIENT_IP_HEADER, ip);
	// Rebuilt from parts: the server runtime's Request subclass (srvx) can't be
	// passed to the Request constructor directly.
	const hasBody = request.method !== "GET" && request.method !== "HEAD";
	return new Request(request.url, {
		method: request.method,
		headers,
		signal: request.signal,
		...(hasBody ? { body: request.body, duplex: "half" } : {}),
	});
};

/**
 * A keyed hash of a client IP, for rate limits on public forms (the contact form, a
 * published Forms survey): stored instead of the IP, and keyed, so it can't be
 * reversed by hashing every IPv4 address. Of the address's network (clientNetwork), so
 * one IPv6 connection is one client. Null when the IP is unknown.
 *
 * Core, for any public form: a project stripped of both demo layers has no caller
 * yet, so knip is told the export is kept on purpose (Task 45).
 *
 * @public
 */
export const clientIpHash = (ip: string | undefined): string | null =>
	ip ? createHmac("sha256", serverEnv.BETTER_AUTH_SECRET).update(clientNetwork(ip)).digest("hex").slice(0, 32) : null;
