import { readdirSync, readFileSync } from "node:fs";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { acquireLease, defineCron, monitorConfig, releaseLease, runSteps } from "@/server/http/cron";
import { createTestDb } from "../utils/test-db";

/** Sentry's `withMonitor`, recording each check-in's outcome as the SDK would send it. */
const checkIns = vi.hoisted(() => [] as { slug: string; status: "ok" | "error"; config: unknown }[]);
vi.mock("@sentry/tanstackstart-react", () => ({
	captureException: vi.fn(),
	withMonitor: async (slug: string, callback: () => Promise<unknown>, config: unknown) => {
		try {
			const result = await callback();
			checkIns.push({ slug, status: "ok", config });
			return result;
		} catch (error) {
			checkIns.push({ slug, status: "error", config });
			throw error;
		}
	},
}));

/** `defineCron` (decision 0300): the secret, one run at a time, named steps, failures reported. */
const env = await createTestDb();
afterAll(() => env.close());
beforeEach(() => {
	checkIns.length = 0;
	return env.reset();
});

const SECRET = "cron-secret-0123456789";
const asCron = (secret = SECRET) =>
	new Request("https://app.test/api/cron/job", { headers: { authorization: `Bearer ${secret}` } });

/** A job with these steps; `secret: null` is a deployment without CRON_SECRET. */
const job = (steps: Record<string, () => Promise<object>>, secret: string | null = SECRET) =>
	defineCron({ name: "job", schedule: "0 4 * * *", steps: () => steps, db: env.db, secret: () => secret ?? undefined });

const quiet = () => {
	vi.spyOn(console, "info").mockImplementation(() => {});
	vi.spyOn(console, "warn").mockImplementation(() => {});
	return vi.spyOn(console, "error").mockImplementation(() => {});
};

describe("defineCron", () => {
	it("doesn't exist without its secret, and refuses another token", async () => {
		quiet();
		const run = vi.fn(async () => ({}));
		expect((await job({ run }, null).fetch(asCron())).status).toBe(404);
		expect((await job({ run }).fetch(asCron("wrong-secret-000000000"))).status).toBe(401);
		expect((await job({ run }).fetch(new Request("https://app.test/api/cron/job"))).status).toBe(401);
		expect(run).not.toHaveBeenCalled();
	});

	it("runs its steps in order and answers what each left, with its time", async () => {
		const info = vi.spyOn(console, "info").mockImplementation(() => {});
		const order: string[] = [];
		const response = await job({
			first: async () => {
				order.push("first");
				return { made: 2 };
			},
			second: async () => {
				order.push("second");
				return { sent: 1 };
			},
		}).fetch(asCron());
		expect(response.status).toBe(200);
		const body = await response.json();
		expect(order).toEqual(["first", "second"]);
		expect(body).toMatchObject({ ok: true, first: { ok: true, made: 2 }, second: { ok: true, sent: 1 } });
		expect(Object.keys(body.timings)).toEqual(["first", "second"]);
		const line = info.mock.calls.map(([text]) => JSON.parse(String(text))).find((entry) => entry.msg === "cron");
		expect(line).toMatchObject({ job: "job", ok: true, results: { first: { made: 2 } } });
	});

	it("goes on past a failing step, reports it, and answers 500", async () => {
		const error = quiet();
		const after = vi.fn(async () => ({ done: true }));
		const response = await job({
			broken: async () => {
				throw new Error("digest provider down");
			},
			after,
		}).fetch(asCron());
		expect(response.status).toBe(500);
		expect(await response.json()).toMatchObject({ ok: false, broken: { ok: false }, after: { ok: true, done: true } });
		expect(after).toHaveBeenCalledOnce();
		const lines = error.mock.calls.map(([text]) => JSON.parse(String(text)));
		expect(lines).toContainEqual(
			expect.objectContaining({ msg: "cron step failed", job: "job", step: "broken", error: "digest provider down" }),
		);
		expect(lines).toContainEqual(expect.objectContaining({ msg: "cron", ok: false, failed: ["broken"] }));
	});

	it("runs one at a time: a second request while one runs is skipped", async () => {
		quiet();
		let finish: () => void = () => {};
		const slow = job({
			slow: () =>
				new Promise<object>((resolve) => {
					finish = () => resolve({});
				}),
		});
		const first = slow.fetch(asCron());
		await vi.waitFor(async () => expect(await env.db.query.rateLimit.findFirst()).toBeDefined());
		const second = await slow.fetch(asCron());
		expect(await second.json()).toEqual({ ok: true, skipped: "running" });
		finish();
		expect((await first).status).toBe(200);
		// The lease is given back: the next run runs.
		expect(await (await job({ again: async () => ({}) }).fetch(asCron())).json()).toMatchObject({ ok: true });
	});
});

describe("the Sentry monitor", () => {
	it("checks in ok with the job's schedule, margin and longest run", async () => {
		quiet();
		await job({ fine: async () => ({}) }).fetch(asCron());
		expect(checkIns).toEqual([
			{
				slug: "cron-job",
				status: "ok",
				config: {
					schedule: { type: "crontab", value: "0 4 * * *" },
					timezone: "Etc/UTC",
					checkinMargin: 60,
					maxRuntime: 15,
				},
			},
		]);
	});

	it("checks in an error when a step fails, and still answers the run", async () => {
		quiet();
		const response = await job({
			broken: async () => {
				throw new Error("down");
			},
		}).fetch(asCron());
		expect(response.status).toBe(500);
		expect(await response.json()).toMatchObject({ ok: false, broken: { ok: false } });
		expect(checkIns).toMatchObject([{ slug: "cron-job", status: "error" }]);
	});

	it("checks in an error when building the steps throws", async () => {
		quiet();
		const broken = defineCron({
			name: "job",
			schedule: "0 4 * * *",
			steps: () => {
				throw new Error("no steps");
			},
			db: env.db,
			secret: () => SECRET,
		});
		expect((await broken.fetch(asCron())).status).toBe(500);
		expect(checkIns).toMatchObject([{ slug: "cron-job", status: "error" }]);
	});

	it("doesn't check in a run skipped for the lease", async () => {
		quiet();
		await acquireLease(env.db, "job", 15 * 60_000);
		expect(await (await job({ fine: async () => ({}) }).fetch(asCron())).json()).toEqual({
			ok: true,
			skipped: "running",
		});
		expect(checkIns).toEqual([]);
	});

	it("gives up after the lease, rounded up to a minute", () => {
		expect(monitorConfig("* * * * *", 90_000).maxRuntime).toBe(2);
	});

	it("knows each job by the schedule vercel.json runs it on", () => {
		const crons: { path: string; schedule: string }[] = JSON.parse(readFileSync("vercel.json", "utf8")).crons;
		const routes = readdirSync("src/server/routes").filter((file) => file.startsWith("cron-"));
		expect(routes.length).toBeGreaterThan(0);
		for (const file of routes) {
			const source = readFileSync(`src/server/routes/${file}`, "utf8");
			const name = /name: "([a-z-]+)"/.exec(source)?.[1];
			const schedule = /schedule: "([^"]+)"/.exec(source)?.[1];
			expect(crons, file).toContainEqual({ path: `/api/cron/${name}`, schedule });
		}
	});
});

describe("the lease", () => {
	it("is held by one run, and taken over once it is older than its time", async () => {
		expect(await acquireLease(env.db, "x", 60_000, 1_000)).toBe(true);
		expect(await acquireLease(env.db, "x", 60_000, 30_000)).toBe(false);
		// The run that held it died without giving it back.
		expect(await acquireLease(env.db, "x", 60_000, 62_000)).toBe(true);
		await releaseLease(env.db, "x", 62_000);
		expect(await acquireLease(env.db, "x", 60_000, 62_001)).toBe(true);
	});

	it("is given back only by the run that holds it", async () => {
		expect(await acquireLease(env.db, "x", 60_000, 1_000)).toBe(true);
		// The first run outlived its lease, and a second took it over.
		expect(await acquireLease(env.db, "x", 60_000, 62_000)).toBe(true);
		// The first one finishes: the second's lease stays, so a third waits.
		await releaseLease(env.db, "x", 1_000);
		expect(await acquireLease(env.db, "x", 60_000, 63_000)).toBe(false);
		await releaseLease(env.db, "x", 62_000);
		expect(await acquireLease(env.db, "x", 60_000, 63_001)).toBe(true);
	});
});

describe("runSteps", () => {
	it("keeps what each step returned under its name", async () => {
		const run = await runSteps("plain", { a: async () => ({ n: 1 }), b: async () => ({}) });
		expect(run).toMatchObject({ ok: true, results: { a: { ok: true, n: 1 }, b: { ok: true } }, failed: [] });
	});
});
