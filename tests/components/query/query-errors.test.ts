/**
 * What every failed read and write does in the browser (src/lib/query.ts, decision 0306): a bug is
 * reported, a refusal is not; a refresh that failed behind data already on screen says so once.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const toastError = vi.fn();
const captureException = vi.fn();
vi.mock("sonner", () => ({ toast: { error: toastError } }));
vi.mock("@/lib/observability/sentry-client", () => ({ captureException }));

const { AppError } = await import("@/lib/errors");
const { createQueryClient } = await import("@/lib/query");
const { WriteDiscarded } = await import("@/lib/crud/write-endings");

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => {
	toastError.mockClear();
	captureException.mockClear();
});

const failingRead = async (error: Error, data?: string) => {
	const client = createQueryClient();
	if (data !== undefined) client.setQueryData(["thing"], data);
	await client
		.query({ queryKey: ["thing"], queryFn: () => Promise.reject(error), retry: false, staleTime: 0 })
		.catch(() => undefined);
	await settle();
	await settle();
};

describe("a failed read", () => {
	it("reports a bug, not a refusal", async () => {
		await failingRead(new TypeError("x is undefined"));
		expect(captureException).toHaveBeenCalledTimes(1);
		await failingRead(new AppError("FORBIDDEN", "no"));
		expect(captureException).toHaveBeenCalledTimes(1);
	});

	it("says so when the page keeps showing what it had", async () => {
		await failingRead(new AppError("INTERNAL", "boom"), "loaded before");
		expect(toastError).toHaveBeenCalledTimes(1);
		expect(toastError.mock.calls[0]?.[1]).toEqual({ id: "query-refresh-failed" });
	});

	it("leaves a first load's failure to the page's error state", async () => {
		await failingRead(new AppError("INTERNAL", "boom"));
		expect(toastError).not.toHaveBeenCalled();
	});
});

describe("a failed write", () => {
	it("reports a bug, not a refusal", async () => {
		const client = createQueryClient();
		const run = (error: Error) =>
			client
				.getMutationCache()
				.build(client, { mutationFn: () => Promise.reject(error) })
				.execute(undefined)
				.catch(() => undefined);
		await run(new AppError("CONFLICT", "stale"));
		expect(captureException).not.toHaveBeenCalled();
		// The engine's quiet endings (an Undo) and a dropped connection are no bugs.
		await run(new WriteDiscarded());
		await run(new TypeError("Failed to fetch"));
		expect(captureException).not.toHaveBeenCalled();
		await run(new TypeError("broken"));
		expect(captureException).toHaveBeenCalledTimes(1);
	});
});
