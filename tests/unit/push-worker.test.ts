import { describe, expect, it, vi } from "vitest";
import { appWorker } from "@/server/pwa/worker";

/**
 * The push part of a section's service worker (decision 0380), run against a stand-in for the worker's `self`:
 * a push becomes a notification, and a click focuses the tab on its page or opens it, never
 * another site's.
 */

const ORIGIN = "https://app.example";
const SCOPE = `${ORIGIN}/app/taskline`;
/** The worker as dev and tests serve it: no build, so only its lifecycle and push (decision 0470). */
const WORKER = appWorker({ scope: "/app/taskline", build: null, assets: "/assets/", shell: [], offline: "" });

type Handler = (event: object) => void;

function startWorker(windows: Array<{ url: string; focus: () => Promise<unknown> }> = []) {
	const handlers = new Map<string, Handler>();
	const shown: Array<{ title: string; options: Record<string, unknown> }> = [];
	const opened: string[] = [];
	const self = {
		addEventListener: (type: string, handler: Handler) => handlers.set(type, handler),
		skipWaiting: () => undefined,
		location: new URL(`${SCOPE}/sw.js`),
		registration: {
			scope: SCOPE,
			showNotification: async (title: string, options: Record<string, unknown>) => {
				shown.push({ title, options });
			},
		},
		clients: {
			claim: async () => undefined,
			matchAll: async () => windows,
			openWindow: async (url: string) => {
				opened.push(url);
			},
		},
	};
	new Function("self", WORKER)(self);
	/** Dispatches an event and waits for what it asked the worker to wait on. */
	const dispatch = async (type: string, event: object) => {
		const waits: Array<Promise<unknown>> = [];
		handlers.get(type)?.({ ...event, waitUntil: (promise: Promise<unknown>) => waits.push(promise) });
		await Promise.all(waits);
	};
	return { dispatch, shown, opened };
}

const pushOf = (body: unknown) => ({ data: { json: () => (typeof body === "string" ? JSON.parse(body) : body) } });
const clickOn = (url: unknown) => ({ notification: { close: vi.fn(), data: { url } } });

describe("the push worker", () => {
	it("shows a push as a notification, its tag and link kept", async () => {
		const worker = startWorker();
		await worker.dispatch(
			"push",
			pushOf({
				title: "WEB-4 · Login",
				body: "Bikash assigned you",
				url: "/x",
				tag: "taskline:4",
				icon: "/i.png",
				lang: "ne",
			}),
		);
		expect(worker.shown).toEqual([
			{
				title: "WEB-4 · Login",
				options: { body: "Bikash assigned you", tag: "taskline:4", icon: "/i.png", lang: "ne", data: { url: "/x" } },
			},
		]);
	});

	it("still shows something for a push it can't read", async () => {
		const worker = startWorker();
		await worker.dispatch("push", pushOf("{not json"));
		expect(worker.shown[0]?.title).toBe("app.example");
	});

	it("focuses the tab already on the page, else opens it, and never leaves the site", async () => {
		const focus = vi.fn(async () => undefined);
		const worker = startWorker([{ url: `${ORIGIN}/app/taskline/team/t/WEB-4`, focus }]);
		await worker.dispatch("notificationclick", clickOn(`${ORIGIN}/app/taskline/team/t/WEB-4`));
		expect(focus).toHaveBeenCalledOnce();
		expect(worker.opened).toEqual([]);

		await worker.dispatch("notificationclick", clickOn("/ne/app/taskline/inbox"));
		await worker.dispatch("notificationclick", clickOn("https://evil.example/phish"));
		await worker.dispatch("notificationclick", clickOn(42));
		expect(worker.opened).toEqual([`${ORIGIN}/ne/app/taskline/inbox`, SCOPE, SCOPE]);
	});
});
