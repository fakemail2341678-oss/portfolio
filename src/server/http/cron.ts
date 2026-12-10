import "@tanstack/react-start/server-only";
import { and, eq, sql } from "drizzle-orm";
import { rateLimit } from "../db/schema";
import type { Db } from "../db/types";
import { serverEnv } from "../env";
import { errorFields, log } from "../log";
import { type ApiRoute, defineApiRoute, jsonResponse } from "./api-route";

/**
 * The one way to write a scheduled job (decision 0300). A job is a list of named steps:
 *
 *   export default defineCron({ name: "kharcha", schedule: "30 1 * * *", steps: () => kharchaCronSteps(db) }).nitro;
 *
 * - **The secret:** `Authorization: Bearer <CRON_SECRET>`, which Vercel Cron sends. Without
 *   CRON_SECRET the route doesn't exist (404); another token is a 401.
 * - **One run at a time,** on every instance: a run takes a lease first, and a second
 *   request while it is held answers `{ ok: true, skipped: "running" }` (Vercel may
 *   deliver one event twice).
 * - **Named steps, each on its own:** one failing leaves the others done. Every step
 *   is timed. Steps must be safe to run again: that is what a failed run needs next day.
 * - **Failures reported:** a failed step is logged with its stack and sent to Sentry,
 *   and the run answers 500 with `ok: false`, so the host's cron log shows it.
 * - **Watched by Sentry Crons** (decision 0422): each run checks in to the monitor
 *   `cron-<name>`, created from `schedule` on the first check-in. A run with a failed step
 *   checks in as an error; a run that never comes, or outlives the lease, is reported as
 *   missed or timed out. Without a DSN the check-ins go nowhere and the job runs as before.
 *
 * The answer is `{ ok, ms, timings, <step>: { ok, …what it returned } }`.
 */
export type CronSteps = Record<string, () => Promise<object>>;

/** What a step left: what it returned and `ok: true`, or `ok: false` when it threw. */
export type StepResult<T> = ({ ok: true } & T) | { ok: false };

/** What a cron run reports: whether it passed, each step's result and time, and the steps that failed. */
export type CronRun<T extends CronSteps> = {
	ok: boolean;
	ms: number;
	results: { [K in keyof T]: StepResult<Awaited<ReturnType<T[K]>>> };
	timings: { [K in keyof T]: number };
	failed: string[];
};

/** Runs a job's steps in order, each on its own, and says what each left and how long it took. */
// learn:start steps
export async function runSteps<T extends CronSteps>(job: string, steps: T): Promise<CronRun<T>> {
	const started = performance.now();
	const results: Record<string, object> = {};
	const timings: Record<string, number> = {};
	const failed: string[] = [];
	for (const [step, run] of Object.entries(steps)) {
		const stepStarted = performance.now();
		try {
			results[step] = { ok: true, ...(await run()) };
		} catch (error) {
			failed.push(step);
			results[step] = { ok: false };
			log("error", "cron step failed", { job, step, ...errorFields(error, { stack: true }) });
			void import("@sentry/tanstackstart-react").then((Sentry) =>
				Sentry.captureException(error, { tags: { cron: job, step } }),
			);
		}
		timings[step] = Math.round(performance.now() - stepStarted);
	}
	return {
		ok: failed.length === 0,
		ms: Math.round(performance.now() - started),
		results: results as CronRun<T>["results"],
		timings: timings as CronRun<T>["timings"],
		failed,
	};
}
// learn:end steps

/** A run whose steps did not all pass: thrown inside the monitor so its check-in is an error, then unwrapped. */
class FailedRun<R> {
	constructor(readonly run: R) {}
}

/** What Sentry is told about a job's monitor: its crontab in UTC, the margin and the longest run, in minutes. */
export function monitorConfig(schedule: string, leaseMs: number) {
	return {
		schedule: { type: "crontab" as const, value: schedule },
		timezone: "Etc/UTC",
		// Vercel's Hobby plan runs a daily cron anywhere within its hour; Coolify runs it on the minute.
		checkinMargin: 60,
		// The lease's length: past it another run may start, so a run that long has failed.
		maxRuntime: Math.ceil(leaseMs / 60_000),
	};
}

/**
 * Runs a job inside its Sentry cron monitor (`Sentry.withMonitor`): an `in_progress` check-in
 * first, then `ok`, or `error` when a step failed or the job threw. Answers the run either way;
 * only an error thrown outside the steps is thrown on.
 */
async function monitored<R extends { ok: boolean }>(
	name: string,
	schedule: string,
	leaseMs: number,
	work: () => Promise<R>,
): Promise<R> {
	const Sentry = await import("@sentry/tanstackstart-react");
	return Sentry.withMonitor(
		`cron-${name}`,
		async () => {
			const run = await work();
			if (!run.ok) throw new FailedRun(run);
			return run;
		},
		monitorConfig(schedule, leaseMs),
	).catch((error: unknown) => {
		if (error instanceof FailedRun) return error.run as R;
		throw error;
	});
}

const leaseKey = (job: string) => `cron:${job}`;

/**
 * Takes the job's lease, or says another run holds it. A row in Better Auth's
 * `rate_limit` table, as the rate limits of decision 0146 (its key prefixed `cron:`),
 * taken with one upsert: Postgres decides, whichever instance asks. A lease older than
 * `leaseMs` belonged to a run that died, and is taken over.
 */
// learn:start lease
export async function acquireLease(db: Db, job: string, leaseMs: number, now = Date.now()): Promise<boolean> {
	const key = leaseKey(job);
	const taken = await db
		.insert(rateLimit)
		.values({ id: key, key, count: 1, lastRequest: now })
		.onConflictDoUpdate({
			target: rateLimit.key,
			set: { lastRequest: now },
			setWhere: sql`${rateLimit.lastRequest} <= ${now - leaseMs}`,
		})
		.returning({ key: rateLimit.key });
	return taken.length > 0;
}
// learn:end lease

/**
 * Frees the lease this run took (`takenAt`: the `now` it gave `acquireLease`), so the next run
 * need not wait for it to expire. A run that outlived its lease finds another run's there, and
 * leaves it alone.
 */
export async function releaseLease(db: Db, job: string, takenAt: number): Promise<void> {
	await db.delete(rateLimit).where(and(eq(rateLimit.key, leaseKey(job)), eq(rateLimit.lastRequest, takenAt)));
}

/** What defineCron takes: the job's name, its steps and the lease's length. */
export type CronOptions<T extends CronSteps> = {
	/** The job's name in the log and in its lease: "kharcha". */
	name: string;
	/** When the host runs it, as a crontab in UTC, the same as in vercel.json and deployment.md: "30 1 * * *". Sentry's monitor expects it. */
	schedule: string;
	/** The steps, in the order they run. Built per run, so each run has its own "now". */
	steps: () => T | Promise<T>;
	/** How long a run may hold its lease before another may start. 15 minutes. */
	leaseMs?: number;
	/** For tests: the database and the secret, instead of the app's own. */
	db?: Db;
	secret?: () => string | undefined;
};

/** The one way to write a cron route (decision 0300): the bearer secret, one run at a time by lease, every step logged, each run checked in to Sentry Crons (0422). */
// learn:start define
export function defineCron<T extends CronSteps>(options: CronOptions<T>): ApiRoute {
	const { name, schedule, leaseMs = 15 * 60_000 } = options;
	return defineApiRoute({
		name: `cron-${name}`,
		methods: ["GET"],
		secret: options.secret ?? (() => serverEnv.CRON_SECRET),
		// A job runs as long as the host lets it; its lease, not a deadline, keeps a second one out.
		timeoutMs: false,
		handler: async () => {
			const db = options.db ?? (await import("../db/client")).db;
			const takenAt = Date.now();
			if (!(await acquireLease(db, name, leaseMs, takenAt))) {
				log("warn", "cron skipped", { job: name, reason: "running" });
				return jsonResponse(200, { ok: true, skipped: "running" });
			}
			try {
				const run = await monitored(name, schedule, leaseMs, async () => runSteps(name, await options.steps()));
				log(run.ok ? "info" : "error", "cron", {
					job: name,
					ok: run.ok,
					ms: run.ms,
					timings: run.timings,
					...(run.failed.length > 0 ? { failed: run.failed } : {}),
					results: run.results,
				});
				return jsonResponse(run.ok ? 200 : 500, { ok: run.ok, ms: run.ms, timings: run.timings, ...run.results });
			} finally {
				await releaseLease(db, name, takenAt).catch((error: unknown) =>
					log("error", "cron lease not released", { job: name, ...errorFields(error) }),
				);
			}
		},
	});
}
// learn:end define
