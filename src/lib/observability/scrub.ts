/**
 * What leaves the browser and the server for the analytics and error vendors carries no
 * query or fragment (decision 0354). A page's URL can hold a secret: a reset or invitation
 * link's token, an email address, a search. Paths stay, which is what the reports need.
 */

// learn:start posthog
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
// learn:end posthog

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

/** A span's data, and a transaction's spans (fetch and XHR spans, the server's request span). */
type SpanData = { data?: Record<string, unknown> };
type SentrySpans = { spans?: SpanData[]; contexts?: { trace?: SpanData } };

/** The span attributes that hold a URL, and those that hold only its query or fragment. */
const SPAN_URL_FIELDS = ["url", "url.full", "http.url", "http.target"] as const;
const SPAN_QUERY_FIELDS = ["http.query", "url.query", "http.fragment", "url.fragment"] as const;

/** A span's data with its URLs cut to their paths and its query fields gone. */
function scrubSpanData<T extends SpanData>(span: T): T {
	if (!span.data) return span;
	const data = { ...span.data };
	for (const field of SPAN_URL_FIELDS) {
		const value = data[field];
		if (typeof value === "string") data[field] = withoutQuery(value);
	}
	for (const field of SPAN_QUERY_FIELDS) delete data[field];
	return { ...span, data };
}

/**
 * A Sentry event (error or transaction) with its request's URL and Referer (however its name is
 * cased: Node's headers are lowercase) cut to their paths, its spans' URLs too, and no query's
 * parameters.
 */
export function scrubSentryEvent<T extends { request?: SentryRequest } & SentryErrors & SentrySpans>(original: T): T {
	let event = scrubErrors(original);
	if (event.spans) event = { ...event, spans: event.spans.map(scrubSpanData) };
	if (event.contexts?.trace)
		event = { ...event, contexts: { ...event.contexts, trace: scrubSpanData(event.contexts.trace) } };
	if (!event.request) return event;
	const { query_string: _query, ...request } = event.request;
	if (request.url) request.url = withoutQuery(request.url);
	if (request.headers) {
		request.headers = Object.fromEntries(
			Object.entries(request.headers).map(([name, value]) => [
				name,
				name.toLowerCase() === "referer" ? withoutQuery(value) : value,
			]),
		);
	}
	return { ...event, request };
}

/** The request header a streamed span names a URL in: the page the request was made from. */
const SPAN_URL_HEADER_FIELDS = ["http.request.header.referer"] as const;

/** An attribute's URL cut to its path: a string, a header's list of strings, or either with its unit. */
function attributeWithoutQuery(value: unknown): unknown {
	if (typeof value === "string") return withoutQuery(value);
	if (Array.isArray(value)) return value.map(attributeWithoutQuery);
	if (value && typeof value === "object" && "value" in value)
		return { ...value, value: attributeWithoutQuery(value.value) };
	return value;
}

/**
 * Sentry's `beforeSendSpan` (decision 0389): the span with its URLs, and the Referer of the request
 * it served, cut to their paths and its query and fragment fields gone. Sentry 11 streams spans
 * (`traceLifecycle: "stream"`) and never calls `beforeSendTransaction`, so this is where a trace's
 * URLs are scrubbed.
 */
export function scrubStreamedSpan<T extends { attributes: Record<string, unknown> }>(span: T): T {
	const attributes = { ...span.attributes };
	for (const field of [...SPAN_URL_FIELDS, ...SPAN_URL_HEADER_FIELDS]) {
		if (field in attributes) attributes[field] = attributeWithoutQuery(attributes[field]);
	}
	for (const field of SPAN_QUERY_FIELDS) delete attributes[field];
	return { ...span, attributes };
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
