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

describe("analyticsAssetsHostOf", () => {
	it("maps PostHog Cloud's ingest hosts to their assets hosts and keeps a proxy's own", async () => {
		const { analyticsAssetsHostOf } = await import("@/lib/observability/analytics");
		expect(analyticsAssetsHostOf("https://us.i.posthog.com")).toBe("https://us-assets.i.posthog.com");
		expect(analyticsAssetsHostOf("https://eu.i.posthog.com/")).toBe("https://eu-assets.i.posthog.com");
		expect(analyticsAssetsHostOf("https://ph.example.com")).toBe("https://ph.example.com");
	});
});
