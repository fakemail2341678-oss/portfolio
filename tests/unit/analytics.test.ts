// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

/** Browser analytics with a key (src/lib/observability/analytics.ts): consent decides, even mid-download. */

const posthog = vi.hoisted(() => ({
	init: vi.fn(),
	capture: vi.fn(),
	opt_in_capturing: vi.fn(),
	opt_out_capturing: vi.fn(),
	reset: vi.fn(),
	has_opted_out_capturing: vi.fn(() => false),
}));
vi.mock("posthog-js", () => ({ default: posthog }));
vi.mock("@/lib/env/client", () => ({ clientEnv: { VITE_POSTHOG_KEY: "phc_test" } }));

describe("analytics consent", () => {
	it("withdrawn while posthog-js downloads: it never starts, and nothing queued is sent", async () => {
		const analytics = await import("@/lib/observability/analytics");
		const loading = analytics.startAnalytics();
		analytics.track("$pageview");
		analytics.stopAnalytics();
		expect(await loading).toBeNull();
		expect(posthog.init).not.toHaveBeenCalled();
		expect(posthog.capture).not.toHaveBeenCalled();
		expect(analytics.analyticsRunning()).toBe(false);

		// Given again, it starts.
		expect(await analytics.startAnalytics()).toBe(posthog);
		expect(posthog.init).toHaveBeenCalledTimes(1);
		analytics.track("$pageview");
		expect(posthog.capture).toHaveBeenCalledTimes(1);
	});
});

describe("analytics on a prerendered page", () => {
	it("starts only when the visitor opens the page (decision 0382)", async () => {
		vi.resetModules();
		posthog.init.mockClear();
		posthog.capture.mockClear();
		Object.defineProperty(document, "prerendering", { value: true, configurable: true });
		try {
			const analytics = await import("@/lib/observability/analytics");
			const loading = analytics.startAnalytics();
			analytics.track("$pageview");
			await new Promise((resolve) => setTimeout(resolve, 0));
			expect(posthog.init).not.toHaveBeenCalled();
			expect(posthog.capture).not.toHaveBeenCalled();

			Object.defineProperty(document, "prerendering", { value: false, configurable: true });
			document.dispatchEvent(new Event("prerenderingchange"));
			expect(await loading).toBe(posthog);
			expect(posthog.init).toHaveBeenCalledTimes(1);
			expect(posthog.capture).toHaveBeenCalledWith("$pageview", undefined, undefined);
		} finally {
			Reflect.deleteProperty(document, "prerendering");
		}
	});
});

describe("analyticsAssetsHostOf", () => {
	it("maps PostHog Cloud's ingest hosts to their assets hosts and keeps a proxy's own", async () => {
		const { analyticsAssetsHostOf } = await import("@/lib/observability/analytics");
		expect(analyticsAssetsHostOf("https://us.i.posthog.com")).toBe("https://us-assets.i.posthog.com");
		expect(analyticsAssetsHostOf("https://eu.i.posthog.com/")).toBe("https://eu-assets.i.posthog.com");
		expect(analyticsAssetsHostOf("https://ph.example.com")).toBe("https://ph.example.com");
	});
});
