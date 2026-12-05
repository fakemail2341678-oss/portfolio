import type { ErrorEvent } from "@sentry/tanstackstart-react";
import { describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors";
import {
	scrubBreadcrumb,
	scrubPostHogEvent,
	scrubSentryEvent,
	scrubStreamedSpan,
	withoutQuery,
	withoutQueryParams,
} from "@/lib/observability/scrub";
import { dropExpectedErrors, sentryOptions } from "@/lib/observability/sentry";
import { webVitalProperties } from "@/lib/observability/web-vitals";
import {
	createPreferencesStore,
	DEFAULT_PREFERENCES,
	parseCookieHeader,
	parsePreferences,
} from "@/lib/stores/preferences";

describe("Sentry beforeSend", () => {
	const event = (user?: ErrorEvent["user"]): ErrorEvent => ({
		type: undefined,
		event_id: "1",
		...(user ? { user } : {}),
	});

	it("drops AppErrors (expected 4xx, or INTERNAL already reported with the original stack)", () => {
		expect(dropExpectedErrors(event(), { originalException: new AppError("NOT_FOUND") })).toBeNull();
		expect(dropExpectedErrors(event(), { originalException: new AppError("INTERNAL") })).toBeNull();
	});

	it("keeps real errors and strips the client IP, keeping only the user id", () => {
		const kept = dropExpectedErrors(event({ id: "u1", ip_address: "203.0.113.9" }), {
			originalException: new Error("boom"),
		});
		expect(kept?.user).toEqual({ id: "u1" });
		expect(dropExpectedErrors(event(), { originalException: new TypeError("x") })).not.toBeNull();
	});

	it("collects no personal data (decision 0389) and, in development, no traces unless asked to", () => {
		const options = sentryOptions("https://key@o1.ingest.sentry.io/1");
		expect(options.dataCollection).toMatchObject({
			userInfo: false,
			cookies: false,
			httpBodies: [],
			urlQueryParams: false,
			databaseQueryData: false,
			stackFrameVariables: false,
			genAI: { inputs: false, outputs: false },
		});
		expect(options.tracesSampleRate).toBe(0);
		expect(options.beforeSend).toBe(dropExpectedErrors);
	});

	it("traces every development request with VITE_SENTRY_DEV_TRACING=true", async () => {
		vi.stubEnv("VITE_SENTRY_DEV_TRACING", "true");
		vi.resetModules();
		const sentry = await import("@/lib/observability/sentry");
		expect(sentry.sentryOptions("https://key@o1.ingest.sentry.io/1").tracesSampleRate).toBe(1);
	});
});

describe("URLs sent to the vendors (decision 0354)", () => {
	const reset = "https://site.example/ne/reset-password?token=secret-token#top";

	it("keep their path and lose the query and fragment", () => {
		expect(withoutQuery(reset)).toBe("https://site.example/ne/reset-password");
		expect(withoutQuery("/accept?token=x")).toBe("/accept");
		expect(withoutQuery("https://site.example/a")).toBe("https://site.example/a");
	});

	it("reach PostHog without a token, on the event and on the person", () => {
		const event = {
			event: "$pageview",
			properties: { $current_url: reset, $referrer: reset, other: "?token=kept-as-is" },
			$set_once: { $initial_current_url: reset },
		};
		const sent = JSON.stringify(scrubPostHogEvent(event));
		expect(sent).not.toContain("secret-token");
		expect(sent).toContain("kept-as-is");
		expect(scrubPostHogEvent(null)).toBeNull();
	});

	it("and a failed query's parameters reach neither: they are the row (decision 0355)", () => {
		const message = 'Failed query: select "id" from "session" where "token" = $1\nparams: raw-token,a@b.example';
		expect(withoutQueryParams(message)).toBe(
			'Failed query: select "id" from "session" where "token" = $1\nparams: [redacted]',
		);
		// A stack keeps its frames, and a parameter with line breaks hides nothing.
		expect(withoutQueryParams(`Error: ${message}\nsecond line\n    at run (a.js:1:2)`)).toMatch(
			/params: \[redacted\]\n {4}at run \(a\.js:1:2\)$/,
		);
		const event = { exception: { values: [{ type: "Error", value: message }, { value: "plain" }] } };
		const sent = JSON.stringify(scrubSentryEvent(event));
		expect(sent).not.toContain("raw-token");
		expect(sent).toContain("plain");
	});

	it("reach Sentry without a token: errors, transactions and breadcrumbs", () => {
		const request = { url: reset, query_string: "token=secret-token", headers: { Referer: reset } };
		const error = dropExpectedErrors(
			{ type: undefined, event_id: "1", request },
			{ originalException: new Error("boom") },
		);
		expect(JSON.stringify(error)).not.toContain("secret-token");
		expect(JSON.stringify(scrubSentryEvent({ type: "transaction" as const, request }))).not.toContain("secret-token");
		const crumb = scrubBreadcrumb({ category: "navigation", data: { from: reset, to: "/account?tab=1" } });
		expect(crumb.data).toEqual({ from: "https://site.example/ne/reset-password", to: "/account" });

		const options = sentryOptions("https://key@o1.ingest.sentry.io/1");
		expect(options.beforeSendSpan).toBe(scrubStreamedSpan);
		expect(options.beforeBreadcrumb).toBe(scrubBreadcrumb);
	});

	it("reach Sentry in a streamed span without a token: a URL, a header's list, a value with its unit (decision 0389)", () => {
		const span = {
			trace_id: "t",
			span_id: "s",
			name: "GET /ne/reset-password",
			start_timestamp: 1,
			status: "ok" as const,
			is_segment: true,
			attributes: {
				"url.full": reset,
				"url.query": "token=secret-token",
				"http.fragment": "top",
				"http.request.header.referer": [reset],
				"http.url": { value: reset },
				"http.request.method": "GET",
			},
		};
		const sent = scrubStreamedSpan(span);
		expect(JSON.stringify(sent)).not.toContain("secret-token");
		expect(sent.attributes).toEqual({
			"url.full": "https://site.example/ne/reset-password",
			"http.request.header.referer": ["https://site.example/ne/reset-password"],
			"http.url": { value: "https://site.example/ne/reset-password" },
			"http.request.method": "GET",
		});
		expect(sent.name).toBe("GET /ne/reset-password");
	});

	it("reach Sentry from the server without a token: Node's lowercase referer, and a transaction's spans", () => {
		const server = {
			type: undefined,
			event_id: "2",
			request: { url: "/x", headers: { referer: reset, accept: "*/*" } },
		};
		const error = dropExpectedErrors(server, { originalException: new Error("boom") });
		expect(JSON.stringify(error)).not.toContain("secret-token");
		expect(error?.request?.headers).toEqual({ referer: "https://site.example/ne/reset-password", accept: "*/*" });

		const transaction = {
			type: "transaction" as const,
			contexts: { trace: { data: { "url.full": reset } } },
			spans: [
				{ data: { url: reset, "http.query": "?token=secret-token", "http.method": "GET" } },
				{ data: { "http.url": reset, "url.query": "token=secret-token" } },
				{},
			],
		};
		const sent = scrubSentryEvent(transaction);
		expect(JSON.stringify(sent)).not.toContain("secret-token");
		expect(sent.spans[0]?.data).toEqual({ url: "https://site.example/ne/reset-password", "http.method": "GET" });
	});
});

describe("analytics consent preference", () => {
	it("defaults to unset and only accepts granted/denied from the cookie", () => {
		expect(DEFAULT_PREFERENCES.analyticsConsent).toBe("unset");
		expect(parsePreferences({ "analytics-consent": "granted" }).analyticsConsent).toBe("granted");
		expect(parsePreferences({ "analytics-consent": "denied" }).analyticsConsent).toBe("denied");
		expect(parsePreferences({ "analytics-consent": "unset" }).analyticsConsent).toBe("unset");
		expect(parsePreferences({ "analytics-consent": "yes please" }).analyticsConsent).toBe("unset");
	});
});

describe("browser analytics without a key", () => {
	it("is a no-op: nothing to start, nothing tracked", async () => {
		const analytics = await import("@/lib/observability/analytics");
		expect(analytics.analyticsKey).toBeUndefined();
		expect(await analytics.startAnalytics()).toBeNull();
		expect(() => analytics.track("x")).not.toThrow();
		expect(analytics.analyticsRunning()).toBe(false);
	});
});

// The store writes cookies; exercised in jsdom by tests/unit/preferences.test.ts. Here: the action shape.
describe("setAnalyticsConsent", () => {
	it("updates state for every choice", () => {
		const store = createPreferencesStore(DEFAULT_PREFERENCES);
		store.actions.setAnalyticsConsent("granted");
		expect(store.state.analyticsConsent).toBe("granted");
		store.actions.setAnalyticsConsent("unset");
		expect(store.state.analyticsConsent).toBe("unset");
		expect(parseCookieHeader("")).toEqual({});
	});
});

describe("real-user Web Vitals", () => {
	it("sends the metric, a rounded value, its rating and the path only", () => {
		expect(
			webVitalProperties(
				{ name: "CLS", value: 0.012345, rating: "needs-improvement", navigationType: "navigate" },
				"/ne/test-crud",
			),
		).toEqual({
			metric: "CLS",
			value: 0.0123,
			rating: "needs-improvement",
			navigation_type: "navigate",
			path: "/ne/test-crud",
		});
		expect(
			webVitalProperties({ name: "LCP", value: 1234.56, rating: "good", navigationType: "reload" }, "/"),
		).toMatchObject({
			value: 1235,
		});
	});
});
