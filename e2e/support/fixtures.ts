/**
 * The suite's `test`: every page a test opens is watched for console errors and
 * warnings (hydration mismatches included), uncaught errors and CSP violations,
 * and the test fails on any it didn't expect. Also: the harness client and sign-in.
 */
import { existsSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { test as base, type ConsoleMessage, expect, type Page } from "@playwright/test";
import { E2E, type E2EUser } from "../harness/config.ts";
import type { FaultMode, FaultService } from "../harness/faults.ts";
import type { CapturedEmail } from "../harness/inbox.ts";

type Problem = { kind: "console" | "pageerror" | "csp"; text: string };

declare global {
	interface Window {
		__e2e: { cls: number; shifts: string[]; csp: string[] };
	}
}

/** Runs in every page before its scripts: sums layout shifts and records CSP violations. */
const installObservers = () => {
	const state: Window["__e2e"] = { cls: 0, shifts: [], csp: [] };
	window.__e2e = state;
	const describeNode = (node: Node | null | undefined) => {
		if (!(node instanceof Element)) return node?.nodeName ?? "?";
		const id = node.id ? `#${node.id}` : "";
		const classes = typeof node.className === "string" ? node.className.split(/\s+/).slice(0, 3).join(".") : "";
		return `${node.tagName.toLowerCase()}${id}${classes ? `.${classes}` : ""}`;
	};
	type Shift = PerformanceEntry & { value: number; hadRecentInput: boolean; sources?: Array<{ node?: Node }> };
	// Chrome only: Firefox and WebKit (G40) have no layout-shift entries and warn when asked for them;
	// the review that reads `cls` runs in Chrome.
	if (PerformanceObserver.supportedEntryTypes.includes("layout-shift")) {
		new PerformanceObserver((list) => {
			for (const entry of list.getEntries() as Shift[]) {
				if (entry.hadRecentInput) continue;
				state.cls += entry.value;
				state.shifts.push(
					`${entry.value.toFixed(4)}: ${(entry.sources ?? []).map((s) => describeNode(s.node)).join(", ")}`,
				);
			}
		}).observe({ type: "layout-shift", buffered: true });
	}
	document.addEventListener("securitypolicyviolation", (event) => {
		state.csp.push(
			`${event.effectiveDirective} blocked ${event.blockedURI || "inline"} (${event.sourceFile}:${event.lineNumber})`,
		);
	});
};

/** A 403/404 page logs the browser's own line for its document; expected when the test asks for that status. */
export const RESOURCE_STATUS = (status: number) =>
	new RegExp(`Failed to load resource: the server responded with a status of ${status}`);

/**
 * What Firefox and WebKit write to the console about themselves, not about the app, each with why
 * it isn't a fault (G40, decision 0407). Chrome writes none of them; the guard lets them pass in
 * every browser, so a test reads the same everywhere.
 */
const BROWSER_NOTES: Array<{ pattern: RegExp; why: string }> = [
	{
		pattern: /not cross-origin isolated because the Cross-Origin-(Embedder|Opener)-Policy/,
		why: "WebKit, when a script reads SharedArrayBuffer (a library's deep clone checks for it); nothing here needs isolation",
	},
	{
		pattern: /localhost:\d+\/_serverFn\/\S+ due to access control checks/,
		why: "WebKit rejects a same-origin call still in flight when the page navigates away, in these words (a CORS refusal can't happen on the same origin)",
	},
	{
		pattern: /was preloaded using link preload but not used within a few seconds/,
		why: "WebKit, on the modulepreload of a route's split notFoundComponent, which only a 404 runs",
	},
	{
		pattern: /preloaded with link preload was not used within a few seconds/,
		why: "Firefox, on a font preload when the machine is busy: the preload has crossorigin and the hashed URL app.css asks for",
	},
	{
		pattern: /Preload of .* was ignored due to unknown “as” or “type” values, or non-matching “media” attribute/,
		why: "Firefox, on the hero preload for the other screen shape: its media keeps it from downloading (decision 0245)",
	},
	{
		pattern: /Permissions Policy: Skipping unsupported feature name “(autoplay|encrypted-media|picture-in-picture)”/,
		why: "Firefox knows only some of the features Marquee's player and trailer frames ask for (allow=…) for Chrome and Safari",
	},
	{
		pattern: /A speculation rule set was inserted into the document but will be ignored/,
		why: "Chrome, when a client-side navigation enters the portfolio from another section: React writes the _site layout's speculation rules inert, which decision 0382 accepts (prerendering starts on the next document load)",
	},
	{
		pattern: /Error with Permissions-Policy header: Unrecognized feature: 'browsing-topics'/,
		why: "Playwright's own Chromium (G43's Linux image) is built without Chrome's Topics API; the header turns it off in Chrome",
	},
	{
		pattern: /Ignoring ‘x-frame-options’ because of ‘frame-ancestors’ directive/,
		why: "both headers are sent on purpose: X-Frame-Options for browsers without CSP frame-ancestors",
	},
	{
		pattern: /Media resource http:\/\/localhost:\d+\/chaal\/sounds\/[a-z-]+\.wav could not be decoded/,
		why: "Firefox without a sound device (the container, CI's runners: NS_ERROR_DOM_MEDIA_MEDIASINK_ERR); Chaal's sounds are 16-bit PCM it plays",
	},
	{
		pattern: /This site appears to use a scroll-linked positioning effect/,
		why: "Firefox's hint about sticky headers that move on scroll; a performance note, not an error",
	},
	{
		pattern: /Layout was forced before the page was fully loaded.*\/marquee\/api\//,
		why: "Firefox, in Marquee's placeholder player (kept as it is): it measures its box as it starts; the flows' layout-shift check still watches the page",
	},
];

/**
 * A console line as text. Firefox and WebKit give an object argument as `JSHandle@object`, and
 * Firefox an Error as its name alone, so an error's arguments are read from the page instead:
 * an Error's message and stack, an object's JSON.
 */
async function describeMessage(message: ConsoleMessage): Promise<string> {
	const text = message.text();
	if (message.type() !== "error" && !text.includes("JSHandle@")) return text;
	const parts = await Promise.all(
		message.args().map((arg) =>
			arg
				.evaluate((value) => {
					if (value instanceof Error) return `${value.name}: ${value.message}\n${value.stack ?? ""}`;
					if (typeof value !== "object" || value === null) return String(value);
					try {
						return JSON.stringify(value).slice(0, 500);
					} catch {
						return Object.prototype.toString.call(value);
					}
				})
				.catch(() => null),
		),
	);
	// An argument already gone with its page, or none given (WebKit's own errors): the browser's text is what is left.
	return parts.length === 0 || parts.includes(null) ? text : parts.join(" ");
}

export class PageGuard {
	readonly problems: Problem[] = [];
	private readonly allowed: RegExp[] = BROWSER_NOTES.map((note) => note.pattern);
	private readonly reading: Promise<void>[] = [];

	/** Lets the current test log messages matching `pattern` (e.g. the 404 resource line). */
	allow(pattern: RegExp) {
		this.allowed.push(pattern);
	}

	watch(page: Page) {
		// Firefox and WebKit abort what a page still loads (a route's chunk, a call) once a navigation
		// leaves it, and the page logs that as it goes; Chrome lets it finish. What a page says while it
		// is being left is no one's to see, so in those two it isn't counted (G40, decision 0407).
		const strict = page.context().browser()?.browserType().name() === "chromium";
		let leaving = false;
		page.on("request", (request) => {
			if (request.isNavigationRequest() && request.frame() === page.mainFrame()) leaving = true;
		});
		page.on("framenavigated", (frame) => {
			if (frame === page.mainFrame()) leaving = false;
		});
		page.on("console", (message) => {
			if (leaving && !strict) return;
			if (message.type() === "error" || message.type() === "warning") {
				this.reading.push(
					describeMessage(message).then((text) => {
						this.problems.push({ kind: "console", text: `${message.type()}: ${text}` });
					}),
				);
			}
		});
		page.on("pageerror", (error) => {
			if (!(leaving && !strict)) this.problems.push({ kind: "pageerror", text: error.message });
		});
	}

	/** Problems not allowed by the test, including CSP violations recorded in `page`. */
	async unexpected(page?: Page) {
		await Promise.all(this.reading);
		if (page && !page.isClosed()) {
			const csp = await page.evaluate(() => window.__e2e?.csp ?? []).catch(() => []);
			for (const text of csp) {
				if (!this.problems.some((problem) => problem.text === text)) this.problems.push({ kind: "csp", text });
			}
		}
		return this.problems.filter((problem) => !this.allowed.some((pattern) => pattern.test(problem.text)));
	}
}

export class Harness {
	/** Emails the fake Resend API received for `to`, oldest first. */
	async emails(to: string): Promise<CapturedEmail[]> {
		const response = await fetch(`${E2E.harnessURL}/e2e/emails?to=${encodeURIComponent(to)}`);
		return (await response.json()) as CapturedEmail[];
	}

	/** Waits for the next email to `to` whose template tag is `tag` (delivery runs in the background). */
	async nextEmail(to: string, tag: string, after = 0): Promise<CapturedEmail> {
		let found: CapturedEmail | undefined;
		await expect
			.poll(
				async () => {
					found = (await this.emails(to)).filter((email) => email.tag === tag)[after];
					return Boolean(found);
				},
				{ message: `a "${tag}" email to ${to}`, timeout: 15_000 },
			)
			.toBe(true);
		return found as CapturedEmail;
	}

	/** Auth endpoints are rate limited per IP, and every test shares 127.0.0.1. */
	async resetRateLimits() {
		await fetch(`${E2E.harnessURL}/e2e/reset-rate-limits`, { method: "POST" });
	}

	/** Makes an outside service fail until `clearFaults()` (G41 only: faults are the whole harness's, e2e/harness/faults.ts). */
	async fault(service: FaultService, mode: FaultMode, ms?: number) {
		const response = await fetch(`${E2E.harnessURL}/e2e/faults`, {
			method: "POST",
			body: JSON.stringify({ service, mode, ms }),
		});
		expect(response.ok, await response.text()).toBe(true);
	}

	/** Every outside service answers again. */
	async clearFaults() {
		await fetch(`${E2E.harnessURL}/e2e/faults`, { method: "DELETE" });
	}

	async testCrudId(slug: string): Promise<string> {
		const response = await fetch(`${E2E.harnessURL}/e2e/test-crud?slug=${encodeURIComponent(slug)}`);
		const row = (await response.json()) as { id?: string };
		if (!row.id) throw new Error(`no seeded Test CRUD item "${slug}"`);
		return row.id;
	}

	// portfolio:start
	/** A portfolio project's or post's id by slug (the seeded ones, or one a flow created). */
	async portfolioId(kind: "project" | "post", slug: string): Promise<string> {
		const response = await fetch(`${E2E.harnessURL}/e2e/portfolio?kind=${kind}&slug=${encodeURIComponent(slug)}`);
		const row = (await response.json()) as { id?: string };
		if (!row.id) throw new Error(`no portfolio ${kind} "${slug}"`);
		return row.id;
	}
	// portfolio:end

	// marquee:start
	/** A Marquee source's id, by its English name (the seeded Servers 1 to 4, or one a flow added). */
	async marqueeSourceId(name: string): Promise<string> {
		const response = await fetch(`${E2E.harnessURL}/e2e/marquee-source?name=${encodeURIComponent(name)}`);
		const row = (await response.json()) as { id?: string };
		if (!row.id) throw new Error(`no Marquee source "${name}"`);
		return row.id;
	}

	/** Today's source standings, by name (Task 65a): what the daily rollup would leave. */
	async marqueeRank(scores: Record<string, number>) {
		await fetch(`${E2E.harnessURL}/e2e/marquee-rank`, { method: "POST", body: JSON.stringify(scores) });
	}

	/** The failures counted against sources per title (Task 65a). */
	async marqueeTitleFails(): Promise<Array<{ failures: number; skip_until: string | null }>> {
		return (await fetch(`${E2E.harnessURL}/e2e/marquee-title-fails`)).json() as Promise<
			Array<{ failures: number; skip_until: string | null }>
		>;
	}

	/** No standings and no per-title failures: the seed order again. */
	async marqueeUnrank() {
		await fetch(`${E2E.harnessURL}/e2e/marquee-rank`, { method: "DELETE" });
	}

	/** Plays today, earlier days' rollups and searches for the overview (Task 69); `false` takes them away. */
	async marqueePlays(on = true) {
		await fetch(`${E2E.harnessURL}/e2e/marquee-plays`, { method: on ? "POST" : "DELETE" });
	}

	/** A published collection and a billboard slot for the review's pages (Task 69): written once, the same on every call. */
	async marqueeCurated(): Promise<{ slug: string; billboard: string; collection: string }> {
		const response = await fetch(`${E2E.harnessURL}/e2e/marquee-curated`, { method: "POST" });
		return (await response.json()) as { slug: string; billboard: string; collection: string };
	}

	/** A party in its lobby, for the review's page (Task 69a). */
	async marqueeParty(): Promise<string> {
		const response = await fetch(`${E2E.harnessURL}/e2e/marquee-party`, { method: "POST" });
		return ((await response.json()) as { code: string }).code;
	}

	/** An alert of new episodes (S1 E1–2) of a series, as the daily check writes it (Task 68). */
	async marqueeAlert(userId: string, tmdbId: number, title: string) {
		await fetch(`${E2E.harnessURL}/e2e/marquee-alert`, {
			method: "POST",
			body: JSON.stringify({ userId, tmdbId, title }),
		});
	}

	// marquee:end

	// kharcha:start
	/** The Kharcha demo account's newest expense of its own, for its page's review. */
	async kharchaExpenseId(email: string): Promise<string> {
		const response = await fetch(`${E2E.harnessURL}/e2e/kharcha-expense?email=${encodeURIComponent(email)}`);
		const row = (await response.json()) as { id?: string };
		if (!row.id) throw new Error(`no Kharcha expense for ${email}`);
		return row.id;
	}

	/** The Kharcha demo account's group and a friend of theirs (Task 90), for their pages' review. */
	async kharchaThreadIds(email: string): Promise<{ groupId: string; personId: string }> {
		const response = await fetch(`${E2E.harnessURL}/e2e/kharcha-threads?email=${encodeURIComponent(email)}`);
		const row = (await response.json()) as { groupId?: string; personId?: string };
		if (!row.groupId || !row.personId) throw new Error(`no Kharcha group or friend for ${email}`);
		return { groupId: row.groupId, personId: row.personId };
	}
	// kharcha:end

	// taskline:start
	/** A team project's id, by key (the old Kanban board URLs redirect by id, decision 0210). */
	async tasklineProjectId(key: string): Promise<string> {
		const response = await fetch(`${E2E.harnessURL}/e2e/taskline-project?key=${encodeURIComponent(key)}`);
		const row = (await response.json()) as { id?: string };
		if (!row.id) throw new Error(`no Taskline project ${key}`);
		return row.id;
	}

	/** A team project's sprint in a state (the demo team's APP has one of each, Task 52). */
	async tasklineSprintId(key: string, state: "active" | "completed" | "planned"): Promise<string> {
		const response = await fetch(`${E2E.harnessURL}/e2e/taskline-sprint?key=${encodeURIComponent(key)}&state=${state}`);
		const row = (await response.json()) as { id?: string };
		if (!row.id) throw new Error(`no ${state} sprint in ${key}`);
		return row.id;
	}
	// taskline:end

	// apps:start
	/** A user's shared review note: its id and the public page's token (the harness makes it on first ask). */
	async reviewNote(user: E2EUser): Promise<{ id: string; token: string }> {
		const email = E2E.users[user].email;
		const response = await fetch(`${E2E.harnessURL}/e2e/note?email=${encodeURIComponent(email)}`);
		const row = (await response.json()) as { id?: string; token?: string };
		if (!row.id || !row.token) throw new Error(`no review note for ${user}`);
		return { id: row.id, token: row.token };
	}
	/** A user's review link, with clicks: its id and slug (the harness makes it on first ask). */
	async reviewLink(user: E2EUser): Promise<{ id: string; slug: string }> {
		const email = E2E.users[user].email;
		const response = await fetch(`${E2E.harnessURL}/e2e/link?email=${encodeURIComponent(email)}`);
		const row = (await response.json()) as { id?: string; slug?: string };
		if (!row.id || !row.slug) throw new Error(`no review link for ${user}`);
		return { id: row.id, slug: row.slug };
	}
	/** A user's review habit, with a year of check-ins: its id (the harness makes it on first ask). */
	async reviewHabit(user: E2EUser): Promise<{ id: string }> {
		const email = E2E.users[user].email;
		const response = await fetch(`${E2E.harnessURL}/e2e/habit?email=${encodeURIComponent(email)}`);
		const row = (await response.json()) as { id?: string };
		if (!row.id) throw new Error(`no review habit for ${user}`);
		return { id: row.id };
	}
	/** A user's published review form, with responses: its id and slug (the harness makes it on first ask). */
	async reviewForm(user: E2EUser): Promise<{ id: string; slug: string }> {
		const email = E2E.users[user].email;
		const response = await fetch(`${E2E.harnessURL}/e2e/form?email=${encodeURIComponent(email)}`);
		const row = (await response.json()) as { id?: string; slug?: string };
		if (!row.id || !row.slug) throw new Error(`no review form for ${user}`);
		return { id: row.id, slug: row.slug };
	}
	// apps:end
}

let runId: Promise<string> | undefined;
/** Changes every time the harness starts, i.e. with every fresh database. */
const harnessRun = () => {
	runId ??= fetch(`${E2E.harnessURL}/e2e/run`)
		.then((response) => response.json() as Promise<{ id: string }>)
		.then((run) => run.id);
	return runId;
};

/**
 * The saved browser state of `user`, signed in through Better Auth's API the first
 * time it's needed for this harness run (the database, and so every session, is new
 * per run). Files are shared by workers and reruns against the same server; the form
 * itself is covered by e2e/flows/auth.spec.ts.
 */
export async function signInState(user: E2EUser): Promise<string> {
	const path = `e2e/.auth/${user}-${await harnessRun()}.json`;
	if (existsSync(path)) return path;
	const harness = new Harness();
	let response: Response;
	for (let attempt = 1; ; attempt++) {
		await harness.resetRateLimits();
		response = await authFetch("/api/auth/sign-in/email", { email: E2E.users[user].email, password: E2E.password });
		if (response.ok) break;
		// Other workers signing in at the same moment can fill the per-IP bucket again.
		if (response.status !== 429 || attempt === 5) {
			throw new Error(`signing in as ${user} failed: ${response.status} ${await response.text()}`);
		}
	}
	const state = { cookies: response.headers.getSetCookie().map(toCookie), origins: [] };
	mkdirSync(dirname(path), { recursive: true });
	// Written whole, then renamed: another worker never reads half a file.
	const partial = `${path}.${process.pid}.tmp`;
	writeFileSync(partial, JSON.stringify(state));
	renameSync(partial, path);
	return path;
}

/**
 * POSTs JSON to Better Auth with the Origin it requires. Plain fetch rather than Playwright's
 * request API: UI mode traces every test, and request contexts created and disposed inside a
 * test broke those traces on Windows (ENOENT on the trace files, failing the test).
 */
export const authFetch = (path: string, body: unknown) =>
	fetch(new URL(path, E2E.baseURL), {
		method: "POST",
		headers: { "content-type": "application/json", origin: E2E.baseURL },
		body: JSON.stringify(body),
	});

/** A Set-Cookie header as a Playwright storage-state cookie for the app's host. */
const toCookie = (header: string) => {
	const [pair = "", ...attributes] = header.split(";").map((part) => part.trim());
	const separator = pair.indexOf("=");
	const attribute = (name: string) =>
		attributes.find((part) => part.toLowerCase().startsWith(`${name}=`))?.slice(name.length + 1);
	const has = (name: string) => attributes.some((part) => part.toLowerCase() === name);
	const maxAge = attribute("max-age");
	const sameSite = attribute("samesite")?.toLowerCase();
	return {
		name: pair.slice(0, separator),
		value: pair.slice(separator + 1),
		domain: new URL(E2E.baseURL).hostname,
		path: attribute("path") ?? "/",
		expires: maxAge ? Math.floor(Date.now() / 1000) + Number(maxAge) : -1,
		httpOnly: has("httponly"),
		secure: has("secure"),
		sameSite: sameSite === "strict" ? "Strict" : sameSite === "none" ? "None" : "Lax",
	} as const;
};

export const test = base.extend<{ guard: PageGuard; harness: Harness; as: E2EUser | undefined }>({
	/** Who the test's browser is signed in as (`test.use(signedIn("admin"))`); anonymous when unset. */
	as: [undefined, { option: true }],
	storageState: async ({ as, storageState }, use) => {
		await use(as ? await signInState(as) : storageState);
	},
	guard: [
		async ({ context, page }, use, testInfo) => {
			const guard = new PageGuard();
			await context.addInitScript(installObservers);
			guard.watch(page);
			context.on("page", (other) => other !== page && guard.watch(other));
			await use(guard);
			const problems = await guard.unexpected(page);
			if (testInfo.status === testInfo.expectedStatus) {
				expect(problems, "console errors/warnings, page errors or CSP violations").toEqual([]);
			}
		},
		{ auto: true },
	],
	// biome-ignore lint/correctness/noEmptyPattern: Playwright fixtures take their dependencies as a destructured object.
	harness: async ({}, use) => {
		await use(new Harness());
	},
});

/** Test options for a browser signed in as `user`: `test.use(signedIn("admin"))`. */
export const signedIn = (user: E2EUser) => ({ as: user });

/**
 * Waits until React has hydrated the page (`<html data-hydrated>`, src/components/layout/hydration-mark.tsx).
 * Call it after a navigation and before pressing a key the page handles: `networkidle` comes
 * before hydration on CI's slower runners, and a key pressed then is lost (decision 0392).
 */
export async function hydrated(page: Page): Promise<void> {
	await expect(page.locator("html[data-hydrated]")).toHaveCount(1, { timeout: 15_000 });
}

export { expect };
