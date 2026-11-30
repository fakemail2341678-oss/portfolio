import { describe, expect, it } from "vitest";
import { isPooled, sessionLimits } from "@/server/db/connection-string";
import { connectWithRetry, isRetryableConnectError } from "@/server/db/pool";

/** The client's limits and its connect retry (src/server/db/client.ts, decision 0302). */
describe("the database client", () => {
	const noWait = async () => {};
	const refused = () => Object.assign(new Error("connect ECONNREFUSED 127.0.0.1:5432"), { code: "ECONNREFUSED" });
	const starting = () =>
		Object.assign(new Error("the database system is starting up"), { code: "57P03", severity: "FATAL" });

	it("opens a connection again while the database wakes, and gives up after three tries", async () => {
		let tries = 0;
		const connected = await connectWithRetry(
			async () => {
				tries++;
				if (tries === 1) throw refused();
				if (tries === 2) throw starting();
				return "client";
			},
			{ sleep: noWait },
		);
		expect([connected, tries]).toEqual(["client", 3]);

		tries = 0;
		await expect(
			connectWithRetry(
				async () => {
					tries++;
					throw refused();
				},
				{ sleep: noWait },
			),
		).rejects.toMatchObject({ code: "ECONNREFUSED" });
		expect(tries).toBe(3);
	});

	it("never tries again for the pool's own wait, a refused login or anything else", async () => {
		expect(isRetryableConnectError(new Error("timeout exceeded when trying to connect"))).toBe(false);
		expect(
			isRetryableConnectError(
				Object.assign(new Error("password authentication failed"), { code: "28P01", severity: "FATAL" }),
			),
		).toBe(false);
		let tries = 0;
		await expect(
			connectWithRetry(
				async () => {
					tries++;
					throw new Error("bad config");
				},
				{ sleep: noWait },
			),
		).rejects.toThrow("bad config");
		expect(tries).toBe(1);
	});

	it("sends its limits when it connects, except through Neon's pooler, which refuses them", () => {
		const pooled = "postgresql://app:secret@ep-quiet-cell-123-pooler.eu-central-1.aws.neon.tech/app?sslmode=require";
		const direct = "postgresql://app:secret@ep-quiet-cell-123.eu-central-1.aws.neon.tech/app?sslmode=require";
		expect(isPooled(pooled)).toBe(true);
		expect(isPooled(direct)).toBe(false);
		expect(isPooled("postgresql://postgres:postgres@127.0.0.1:54320/postgres")).toBe(false);
		expect(sessionLimits(pooled)).toEqual({});
		expect(sessionLimits(direct)).toEqual({ statement_timeout: 15_000, idle_in_transaction_session_timeout: 30_000 });
	});
});
