/// <reference types="k6" />
/**
 * G35's k6 side (decision 0404): what each virtual user does. k6 runs this file itself (it strips
 * the types); scripts/gates/k6.ts writes the plan it reads (`K6_PLAN`, a JSON file): the scenarios
 * and thresholds, the public pages, and the guests' writes as steps. Nothing here names a product:
 * the writes come from the runner, so a template with its products stripped runs the reads alone.
 *
 * A step's data is JSON with three kinds of placeholder string: `$new` (a new UUIDv7, what the
 * app's optimistic creates send), `$today` (the run's date) and `$<n>.<key>` (field `key` of step
 * n's answer, such as the created row's id).
 */
import { check, sleep } from "k6";
import exec from "k6/execution";
import http from "k6/http";
import { answeredError, decodeNode, encodePayload, type WireValue } from "../../tests/utils/server-fn-wire.ts";

/** One call of a write: a server function's id and its data, with placeholders. */
export type K6Step = { fn: string; label: string; data: WireValue };

/** A guest's writes of one product: its cookie and the steps of one write. */
export type K6Guest = { cookie: string; steps: K6Step[] };

/** A product's write: its guests, and how many writes one guest may take (its quota), or null. */
export type K6Write = { name: string; perGuest: number | null; guests: K6Guest[] };

/** The plan scripts/gates/k6.ts writes for one run. */
export type K6Plan = {
	base: string;
	today: string;
	/** Seconds a reader waits between pages (0: as fast as the server answers). */
	think: number;
	reads: Array<{ path: string; heavy: boolean }>;
	writes: K6Write[];
	/** The summary's file (handleSummary writes it). */
	summary: string;
	options: Record<string, unknown>;
};

const plan: K6Plan = JSON.parse(open(__ENV.K6_PLAN ?? ""));

/** The run's scenarios and thresholds, as the runner set them (k6 reads `options` from the script). */
export const options = plan.options;

/** A UUIDv7 (k6's crypto makes v4 only): the time in milliseconds, then random bits. */
function uuidv7(): string {
	const time = Date.now().toString(16).padStart(12, "0");
	const random = crypto.randomUUID().replaceAll("-", "");
	const variant = ((Number.parseInt(random.slice(3, 4), 16) & 3) | 8).toString(16);
	return `${time.slice(0, 8)}-${time.slice(8, 12)}-7${random.slice(0, 3)}-${variant}${random.slice(4, 7)}-${random.slice(7, 19)}`;
}

/** The data with its placeholders filled from the run and the earlier answers. */
function fill(value: WireValue, answers: unknown[]): WireValue {
	if (typeof value === "string") {
		if (value === "$new") return uuidv7();
		if (value === "$today") return plan.today;
		const match = /^\$(\d+)\.(\w+)$/.exec(value);
		if (match) {
			const answer = answers[Number(match[1])] as Record<string, WireValue> | undefined;
			return answer?.[match[2] ?? ""] ?? null;
		}
		return value;
	}
	if (Array.isArray(value)) return value.map((item) => fill(item, answers));
	if (value && typeof value === "object") {
		return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, fill(item, answers)]));
	}
	return value;
}

// learn:start reads
/** A public page, in turn: the visitor of a first load (no cookie, English). */
export function reads() {
	const page = plan.reads[exec.scenario.iterationInTest % plan.reads.length];
	if (!page) return;
	const response = http.get(`${plan.base}${page.path}`, {
		headers: { "accept-language": "en" },
		redirects: 0,
		tags: { kind: page.heavy ? "heavy" : "page", name: page.path },
	});
	check(response, { "page answered 200": () => response.status === 200 });
	if (plan.think > 0) sleep(plan.think);
}
// learn:end reads

/** The guest of a product's write, in turn; with a quota, each guest takes `perGuest` writes. */
function guestOf(write: K6Write, ordinal: number): K6Guest | undefined {
	const index = write.perGuest ? Math.floor(ordinal / write.perGuest) : ordinal % write.guests.length;
	return write.guests[Math.min(index, write.guests.length - 1)];
}

/** One write of a product, in turn: its steps as the app's client calls them. */
export function writes() {
	const turn = exec.scenario.iterationInTest;
	const write = plan.writes[turn % plan.writes.length];
	if (!write) return;
	const guest = guestOf(write, Math.floor(turn / plan.writes.length));
	if (!guest) return;
	const answers: unknown[] = [];
	for (const step of guest.steps) {
		const response = http.post(`${plan.base}/_serverFn/${step.fn}`, encodePayload(fill(step.data, answers)), {
			headers: {
				"x-tsr-serverFn": "true",
				accept: "application/json",
				"content-type": "application/json",
				"sec-fetch-site": "same-origin",
				cookie: guest.cookie,
			},
			// Its own jar: guests share virtual users, and one guest's refreshed cookie must not ride along.
			jar: new http.CookieJar(),
			tags: { kind: "write", name: `${write.name} ${step.label}` },
		});
		let decoded: unknown;
		try {
			decoded = decodeNode(JSON.parse(String(response.body)));
		} catch {
			decoded = undefined;
		}
		const error = answeredError(decoded);
		const ok = check(response, {
			"write answered 200": () => response.status === 200,
			"write not refused": () => decoded !== undefined && !error,
		});
		if (!ok) {
			console.warn(`${write.name} ${step.label}: ${response.status} ${error ? JSON.stringify(error) : ""}`);
			return;
		}
		answers.push((decoded as { result?: unknown } | undefined)?.result ?? decoded);
	}
}

/** The summary as JSON for the runner, which prints its own table. */
export function handleSummary(data: object) {
	return { [plan.summary]: JSON.stringify(data) };
}
