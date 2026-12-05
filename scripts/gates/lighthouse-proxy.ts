/**
 * An HTTP/2 proxy with brotli in front of the e2e harness's server, for Lighthouse (G32, decision
 * 0403). The harness's server compresses nothing and speaks HTTP/1.1, which Coolify's and Vercel's
 * edges never serve: through it Lighthouse measures slow-4G downloads of raw JavaScript, six
 * requests at a time (0181, 0245). The certificate is a throwaway one made with `openssl` (Git Bash
 * and the CI runners have it); Chrome is started with `--ignore-certificate-errors`.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { request } from "node:http";
import { createSecureServer, type Http2SecureServer } from "node:http2";
import path from "node:path";
import { brotliCompressSync, constants } from "node:zlib";

const COMPRESSIBLE = /text\/|javascript|json|xml|svg|manifest/;

/** Headers HTTP/2 forbids, and the ones the proxy rewrites. */
const DROPPED = new Set([
	"connection",
	"keep-alive",
	"transfer-encoding",
	"upgrade",
	"content-length",
	"content-encoding",
]);

/** `openssl` from the PATH, or on Windows the one Git for Windows ships (PowerShell's PATH lacks it). */
function openssl(): string {
	if (process.platform !== "win32") return "openssl";
	try {
		execFileSync("openssl", ["version"], { stdio: "ignore" });
		return "openssl";
	} catch {
		// git --exec-path is <git>/mingw64/libexec/git-core; openssl is <git>/mingw64/bin/openssl.exe.
		const exec = execFileSync("git", ["--exec-path"], { encoding: "utf8" }).trim();
		return path.join(exec, "..", "..", "bin", "openssl.exe");
	}
}

/** A self-signed certificate for localhost in `dir`, made once. */
function certificate(dir: string) {
	mkdirSync(dir, { recursive: true });
	const key = `${dir}/key.pem`;
	const cert = `${dir}/cert.pem`;
	if (!existsSync(key) || !existsSync(cert)) {
		execFileSync(
			openssl(),
			[
				"req",
				"-x509",
				"-newkey",
				"rsa:2048",
				"-nodes",
				"-keyout",
				key,
				"-out",
				cert,
				"-days",
				"365",
				"-subj",
				"/CN=localhost",
			],
			{ stdio: "ignore" },
		);
	}
	return { key: readFileSync(key), cert: readFileSync(cert) };
}

/** Starts the proxy on `port`, forwarding to `origin` (`http://host:port`); resolves once it listens. */
export async function startProxy(options: { origin: string; port: number; dir: string }): Promise<Http2SecureServer> {
	const origin = new URL(options.origin);
	const proxy = createSecureServer(certificate(options.dir), (incoming, outgoing) => {
		const headers = Object.fromEntries(Object.entries(incoming.headers).filter(([name]) => !name.startsWith(":")));
		const upstream = request(
			{
				host: origin.hostname,
				port: origin.port,
				path: incoming.url,
				method: incoming.method,
				headers: { ...headers, host: origin.host, "accept-encoding": "identity" },
			},
			(response) => {
				const chunks: Buffer[] = [];
				response.on("data", (chunk: Buffer) => chunks.push(chunk));
				response.on("end", () => {
					const body = Buffer.concat(chunks);
					const type = String(response.headers["content-type"] ?? "");
					const compress =
						COMPRESSIBLE.test(type) &&
						body.length > 512 &&
						String(incoming.headers["accept-encoding"] ?? "").includes("br");
					const sent = compress ? brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }) : body;
					for (const [name, value] of Object.entries(response.headers)) {
						if (value !== undefined && !DROPPED.has(name)) outgoing.setHeader(name, value);
					}
					if (compress) outgoing.setHeader("content-encoding", "br");
					outgoing.setHeader("content-length", sent.length);
					outgoing.writeHead(response.statusCode ?? 502);
					outgoing.end(sent);
				});
			},
		);
		upstream.on("error", () => {
			outgoing.writeHead(502);
			outgoing.end();
		});
		incoming.pipe(upstream);
	});
	await new Promise<void>((resolve) => proxy.listen(options.port, resolve));
	return proxy;
}
