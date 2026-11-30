/**
 * What leaves the browser and the server for the analytics and error vendors carries no
 * query or fragment (decision 0354). A page's URL can hold a secret: a reset or invitation
 * link's token, an email address, a search. Paths stay, which is what the reports need.
 */

/** A URL, or a path, without its query and fragment. */
export function withoutQuery(url: string): string {
	const cut = url.search(/[?#]/);
	return cut === -1 ? url : url.slice(0, cut);
}

/**
 * An error's text without a failed query's parameters (decision 0355). Drizzle's message ends
 * with them ("Failed query: … params: …"), and they are the row: a session's token, a reset
 * link's, an address. The query itself, and a stack's frames, stay.
 */
export const withoutQueryParams = (text: string): string =>
	text.replace(/(\nparams: )[\s\S]*?(?=\n\s+at |$)/g, "$1[redacted]");

/** The PostHog properties that hold a page's URL (its own, and the one before it). */
const POSTHOG_URL_PROPERTIES = ["$current_url", "$referrer", "$initial_current_url", "$initial_referrer"] as const;

/** A PostHog event's property bags: the event's, and those it sets on the person. */
type PostHogEvent = {
	properties?: Record<string, unknown>;
	$set?: Record<string, unknown>;
	$set_once?: Record<string, unknown>;
};

/** PostHog's `before_send`: the event with every URL property cut to its path. */
export function scrubPostHogEvent<T extends PostHogEvent>(event: T | null): T | null {
	if (!event) return event;
	for (const bag of [event.properties, event.$set, event.$set_once]) {
		if (!bag) continue;
		for (const name of POSTHOG_URL_PROPERTIES) {
			const value = bag[name];
			if (typeof value === "string") bag[name] = withoutQuery(value);
		}
	}
	return event;
}

/** The parts of a Sentry event that hold a URL: its request (with the page before it). */
type SentryRequest = { url?: string; query_string?: unknown; headers?: Record<string, string> };
/** The parts that hold an error's text. */
type SentryErrors = { exception?: { values?: Array<{ value?: string }> } };

/** The event's errors, the ones they were caused by included, without a failed query's parameters. */
function scrubErrors<T extends SentryErrors>(event: T): T {
	const values = event.exception?.values;
	if (!values?.some((error) => error.value?.includes("\nparams: "))) return event;
	return {
		...event,
		exception: {
			...event.exception,
			values: values.map((error) => (error.value ? { ...error, value: withoutQueryParams(error.value) } : error)),
		},
	};
}

/** A Sentry event (error or transaction) with its request's URL and Referer cut to their paths, and no query's parameters. */
export function scrubSentryEvent<T extends { request?: SentryRequest } & SentryErrors>(original: T): T {
	const event = scrubErrors(original);
	if (!event.request) return event;
	const { query_string: _query, ...request } = event.request;
	if (request.url) request.url = withoutQuery(request.url);
	if (request.headers?.Referer)
		request.headers = { ...request.headers, Referer: withoutQuery(request.headers.Referer) };
	return { ...event, request };
}

/** The fields of a Sentry breadcrumb's data that hold a URL (fetch and XHR, navigations). */
const BREADCRUMB_URL_FIELDS = ["url", "from", "to"] as const;

/** Sentry's `beforeBreadcrumb`: the breadcrumb with its URLs cut to their paths. */
export function scrubBreadcrumb<T extends { data?: Record<string, unknown> }>(breadcrumb: T): T {
	if (!breadcrumb.data) return breadcrumb;
	const data = { ...breadcrumb.data };
	for (const field of BREADCRUMB_URL_FIELDS) {
		const value = data[field];
		if (typeof value === "string") data[field] = withoutQuery(value);
	}
	return { ...breadcrumb, data };
}
