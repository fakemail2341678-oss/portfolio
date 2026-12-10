/**
 * The network faults of G41 (decision 0408): a test makes one outside service fail, and the
 * harness's stand-in for it answers that way until the test clears it. The app reaches every
 * outside service through the harness (TMDB, Lichess, Cloudinary, Gemini), so its real code
 * meets the fault: `createOutbound`'s timeout, retries and error mapping, then each page's
 * error state.
 *
 *   POST   /e2e/faults  {"service":"tmdb","mode":"down"}   503 to every call
 *          {"service":"lichess","mode":"slow","ms":12000}   each call waits, then answers as usual
 *          {"service":"cloudinary","mode":"reset"}          the connection is cut (a network error)
 *   DELETE /e2e/faults                                      every service answers again
 *
 * Faults are the whole harness's, so only G41 sets them, on one worker (`pnpm test:network`).
 * Each one ends by itself after two minutes, so a stopped run can't leave a service down.
 */
import type { IncomingMessage, ServerResponse } from "node:http";

/** The outside services a test can fail, by the harness paths that stand in for them. */
export const FAULT_SERVICES = {
	tmdb: ["/tmdb/"],
	lichess: ["/lichess/", "/lichess-explorer/", "/lichess-tablebase/"],
	cloudinary: ["/cloudinary/"],
	gemini: ["/gemini/"],
} as const;

/** One of FAULT_SERVICES' names. */
export type FaultService = keyof typeof FAULT_SERVICES;
/** How a service fails: an error status, a slow answer, or a cut connection. */
export type FaultMode = "down" | "slow" | "reset";

type Fault = { mode: FaultMode; ms: number; until: number };

const LIFETIME_MS = 2 * 60_000;
const faults = new Map<FaultService, Fault>();

// The browser uploads to the fake Cloudinary itself (cross-origin): a refusal it can read needs CORS.
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };

const readBody = async (request: IncomingMessage): Promise<string> => {
	const chunks: Buffer[] = [];
	for await (const chunk of request) chunks.push(chunk as Buffer);
	return Buffer.concat(chunks).toString("utf8");
};

const serviceOf = (pathname: string): FaultService | undefined =>
	(Object.keys(FAULT_SERVICES) as FaultService[]).find((service) =>
		FAULT_SERVICES[service].some((prefix) => pathname.startsWith(prefix)),
	);

const answer = (response: ServerResponse, status: number, body: unknown) => {
	response.writeHead(status, { "content-type": "application/json", ...cors });
	response.end(JSON.stringify(body));
};

// learn:start serve
/**
 * The fault controls, then the faults themselves: true when the request was answered here
 * (a control, a refusal, a cut connection); false when the stand-in should answer it, after
 * a slow fault's wait.
 */
export async function serveFaults(url: URL, request: IncomingMessage, response: ServerResponse): Promise<boolean> {
	if (url.pathname === "/e2e/faults") {
		if (request.method === "DELETE") {
			faults.clear();
			answer(response, 200, { cleared: true });
			return true;
		}
		const body = JSON.parse((await readBody(request)) || "{}") as { service?: string; mode?: string; ms?: number };
		const service = body.service as FaultService;
		if (!(service in FAULT_SERVICES) || !["down", "slow", "reset"].includes(body.mode ?? "")) {
			answer(response, 400, { error: `unknown fault ${body.service}/${body.mode}` });
			return true;
		}
		faults.set(service, { mode: body.mode as FaultMode, ms: body.ms ?? 12_000, until: Date.now() + LIFETIME_MS });
		answer(response, 200, { service, mode: body.mode });
		return true;
	}

	const service = serviceOf(url.pathname);
	const fault = service && faults.get(service);
	if (!fault) return false;
	if (fault.until < Date.now()) {
		faults.delete(service);
		return false;
	}
	if (request.method === "OPTIONS") return false;
	if (fault.mode === "down") {
		answer(response, 503, { error: { code: 503, message: `${service} is down (e2e fault)` } });
		return true;
	}
	if (fault.mode === "reset") {
		request.socket.destroy();
		return true;
	}
	await new Promise((resolve) => setTimeout(resolve, fault.ms));
	// The app may have given up meanwhile (its timeout): then there is no one to answer.
	return request.socket.destroyed;
}
// learn:end serve
