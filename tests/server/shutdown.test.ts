import { describe, expect, it, vi } from "vitest";
import { onShutdown, shutdown, waitUntil } from "@/server/http/shutdown";

const later = <T>(ms: number, value: T) => new Promise<T>((resolve) => setTimeout(() => resolve(value), ms));

// The state is shared by every copy of the module (globalThis), so each test leaves nothing running.
describe("graceful shutdown (decision 0427)", () => {
	it("waits for the background work before it runs the closers", async () => {
		const order: string[] = [];
		waitUntil(later(30, null).then(() => order.push("background")));
		onShutdown("first", async () => {
			order.push("closer");
		});
		expect(await shutdown({ backgroundMs: 1000 })).toBe(0);
		expect(order).toEqual(["background", "closer"]);
	});

	it("gives up on background work after the bound and still closes", async () => {
		const close = vi.fn(async () => undefined);
		onShutdown("bounded", close);
		const slow = later(200, null);
		waitUntil(slow);
		const started = Date.now();
		expect(await shutdown({ backgroundMs: 20 })).toBe(1);
		expect(Date.now() - started).toBeLessThan(150);
		expect(close).toHaveBeenCalled();
		await slow;
	});

	it("a failed closer does not stop the others", async () => {
		const after = vi.fn(async () => undefined);
		onShutdown("broken", async () => {
			throw new Error("pool already ended");
		});
		onShutdown("after", after);
		await expect(shutdown({ backgroundMs: 10 })).resolves.toBe(0);
		expect(after).toHaveBeenCalled();
	});

	it("a background task that fails is untracked and adds no unhandled rejection", async () => {
		const unhandled = vi.fn();
		process.on("unhandledRejection", unhandled);
		const failing = Promise.reject(new Error("email provider down"));
		waitUntil(failing);
		await failing.catch(() => undefined);
		await later(10, null);
		process.off("unhandledRejection", unhandled);
		expect(unhandled).not.toHaveBeenCalled();
		expect(await shutdown({ backgroundMs: 10 })).toBe(0);
	});
});
