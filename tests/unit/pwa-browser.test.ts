import { afterEach, describe, expect, it, vi } from "vitest";
import {
	activateWaiting,
	clearSavedData,
	declineInstall,
	keepSavedFor,
	onInstallPrompt,
	registerWhenIdle,
	workerScope,
} from "@/lib/pwa/browser";
import { isPrivateCache, workerCaches } from "@/lib/pwa/caches";

/**
 * An installable section's worker as the page sees it (decisions 0470, 0471 and 0472), against
 * stand-ins for the browser's `navigator.serviceWorker`, Cache API, storage and events: where it
 * registers, when a waiting build is announced, the install offer, and who the saved pages and
 * reads belong to.
 */

afterEach(() => {
	vi.unstubAllGlobals();
	vi.useRealTimers();
});

/** A `localStorage` over a map; `refuse` makes every call throw, as a browser with storage turned off does. */
function storage({ refuse = false } = {}) {
	const items = new Map<string, string>();
	const check = () => {
		if (refuse) throw new DOMException("The operation is insecure.", "SecurityError");
	};
	const store = {
		getItem: (key: string) => {
			check();
			return items.get(key) ?? null;
		},
		setItem: (key: string, value: string) => {
			check();
			items.set(key, value);
		},
		removeItem: (key: string) => {
			check();
			items.delete(key);
		},
	};
	vi.stubGlobal("localStorage", store);
	return items;
}

/** A Cache API holding caches by these names. */
function cachesNamed(names: string[]) {
	const held = new Set(names);
	vi.stubGlobal("caches", {
		keys: async () => [...held],
		delete: async (name: string) => held.delete(name),
	});
	return held;
}

const KHARCHA = workerCaches("/app/kharcha", "b1");
const NE_CHAAL = workerCaches("/ne/app/chaal", "b1");
const MONETAG = "monetag-cache";

describe("an installable section's worker in the browser", () => {
	it("is scoped to the section's path without the closing slash, so its start page is in scope", () => {
		expect(workerScope("/app/kharcha/sw.js")).toBe("/app/kharcha");
		expect(workerScope("/ne/apps/sw.js")).toBe("/ne/apps");
	});

	it("names private only the caches of saved pages and reads, never the files or another site's", () => {
		expect([KHARCHA.pages, KHARCHA.reads, NE_CHAAL.reads].every(isPrivateCache)).toBe(true);
		expect([KHARCHA.files, NE_CHAAL.files, MONETAG, "pages:reads"].some(isPrivateCache)).toBe(false);
	});

	it("deletes every section's saved pages and reads on sign-out, and keeps the files", async () => {
		const held = cachesNamed([KHARCHA.files, KHARCHA.pages, KHARCHA.reads, NE_CHAAL.files, NE_CHAAL.reads, MONETAG]);
		await clearSavedData();
		expect([...held].sort()).toEqual([KHARCHA.files, NE_CHAAL.files, MONETAG].sort());
	});

	it("keeps the saved pages for the person they were saved for, and deletes them for anyone else", async () => {
		const items = storage();
		const held = cachesNamed([KHARCHA.files, KHARCHA.pages, KHARCHA.reads]);
		await keepSavedFor("user-1");
		expect(items.get("app-worker-owner")).toBe("user-1");
		// No owner was stored: whose pages they were can't be known, so they went.
		expect([...held]).toEqual([KHARCHA.files]);

		held.add(KHARCHA.pages);
		await keepSavedFor("user-1");
		expect([...held]).toContain(KHARCHA.pages);

		// The session ran out and someone else signed in on the device.
		await keepSavedFor("user-2");
		expect([...held]).toEqual([KHARCHA.files]);
		expect(items.get("app-worker-owner")).toBe("user-2");

		held.add(KHARCHA.reads);
		await keepSavedFor("");
		expect([...held]).toEqual([KHARCHA.files]);
	});

	it("keeps nothing saved when storage is refused, since the owner can't be known", async () => {
		storage({ refuse: true });
		const held = cachesNamed([KHARCHA.files, KHARCHA.pages]);
		await keepSavedFor("user-1");
		expect([...held]).toEqual([KHARCHA.files]);
	});

	it("does nothing without the Cache API (a page served over plain HTTP)", async () => {
		vi.stubGlobal("caches", undefined);
		await expect(clearSavedData()).resolves.toBeUndefined();
	});
});

/** The page's `window`, its `document` and `navigator.serviceWorker`, with a registration at `scope`. */
function browser({ controlled = true, oldScope = null as string | null } = {}) {
	const window = Object.assign(new EventTarget(), {
		location: { reload: vi.fn() },
		requestIdleCallback: (run: () => void) => setTimeout(run, 0),
		cancelIdleCallback: (handle: ReturnType<typeof setTimeout>) => clearTimeout(handle),
	});
	const document = Object.assign(new EventTarget(), { visibilityState: "visible" });
	const registration = Object.assign(new EventTarget(), {
		waiting: null as object | null,
		installing: null as (EventTarget & { state: string }) | null,
		update: vi.fn(async () => undefined),
	});
	const old = oldScope ? { scope: `https://app.example${oldScope}`, unregister: vi.fn(async () => true) } : undefined;
	const serviceWorker = Object.assign(new EventTarget(), {
		controller: controlled ? {} : null,
		getRegistration: vi.fn(async () => old),
		register: vi.fn(async () => registration),
	});
	vi.stubGlobal("window", window);
	vi.stubGlobal("document", document);
	vi.stubGlobal("navigator", { serviceWorker });
	return { window, document, registration, serviceWorker, old };
}

describe("registering a section's worker", () => {
	it("registers once the page is idle, at the section's path, after removing the push worker's old registration", async () => {
		vi.useFakeTimers();
		const { serviceWorker, old } = browser({ oldScope: "/app/kharcha/" });
		registerWhenIdle("/app/kharcha/sw.js", () => undefined);
		expect(serviceWorker.register).not.toHaveBeenCalled();
		await vi.runAllTimersAsync();
		expect(old?.unregister).toHaveBeenCalledOnce();
		expect(serviceWorker.register).toHaveBeenCalledWith("/app/kharcha/sw.js", { scope: "/app/kharcha" });
	});

	it("leaves a registration at another scope alone, and registers nothing once cancelled", async () => {
		vi.useFakeTimers();
		const kept = browser({ oldScope: "/app/kharcha" });
		registerWhenIdle("/app/kharcha/sw.js", () => undefined);
		await vi.runAllTimersAsync();
		expect(kept.old?.unregister).not.toHaveBeenCalled();

		const cancelled = browser();
		registerWhenIdle("/apps/sw.js", () => undefined)();
		await vi.runAllTimersAsync();
		expect(cancelled.serviceWorker.register).not.toHaveBeenCalled();
	});

	it("announces a new build waiting behind the page's worker, already there or once installed", async () => {
		vi.useFakeTimers();
		const { registration } = browser();
		const waiting = { state: "installed" };
		registration.waiting = waiting;
		const told: unknown[] = [];
		registerWhenIdle("/apps/sw.js", (worker) => told.push(worker));
		await vi.runAllTimersAsync();
		expect(told).toEqual([waiting]);

		const installing = Object.assign(new EventTarget(), { state: "installing" });
		registration.installing = installing;
		registration.dispatchEvent(new Event("updatefound"));
		installing.state = "installed";
		installing.dispatchEvent(new Event("statechange"));
		expect(told).toEqual([waiting, installing]);
	});

	it("never announces the device's first worker: no worker controls the page yet", async () => {
		vi.useFakeTimers();
		const { registration } = browser({ controlled: false });
		registration.waiting = { state: "installed" };
		const told: unknown[] = [];
		registerWhenIdle("/apps/sw.js", (worker) => told.push(worker));
		await vi.runAllTimersAsync();
		expect(told).toEqual([]);
	});

	it("asks for a newer worker when the page is shown again, at most once an hour", async () => {
		vi.useFakeTimers();
		const { registration, document } = browser();
		registerWhenIdle("/apps/sw.js", () => undefined);
		await vi.runAllTimersAsync();
		document.dispatchEvent(new Event("visibilitychange"));
		expect(registration.update).not.toHaveBeenCalled();
		vi.advanceTimersByTime(60 * 60 * 1000);
		document.dispatchEvent(new Event("visibilitychange"));
		document.dispatchEvent(new Event("visibilitychange"));
		expect(registration.update).toHaveBeenCalledOnce();
	});

	it("does nothing in a browser without service workers", () => {
		vi.stubGlobal("navigator", {});
		expect(registerWhenIdle("/apps/sw.js", () => undefined)()).toBeUndefined();
	});

	it("on Reload, tells the waiting worker to take over and reloads once it has", () => {
		const { serviceWorker, window } = browser();
		const waiting = { postMessage: vi.fn() };
		activateWaiting(waiting as unknown as ServiceWorker);
		expect(waiting.postMessage).toHaveBeenCalledWith({ type: "skip-waiting" });
		expect(window.location.reload).not.toHaveBeenCalled();
		serviceWorker.dispatchEvent(new Event("controllerchange"));
		serviceWorker.dispatchEvent(new Event("controllerchange"));
		expect(window.location.reload).toHaveBeenCalledOnce();
	});
});

describe("the install offer", () => {
	it("holds the browser's banner back and offers it once per section, until turned down there", () => {
		const { window } = browser();
		storage();
		const offered: string[] = [];
		const stop = onInstallPrompt("/app/kharcha", () => offered.push("kharcha"));
		const prompt = new Event("beforeinstallprompt", { cancelable: true });
		window.dispatchEvent(prompt);
		expect(prompt.defaultPrevented).toBe(true);
		expect(offered).toEqual(["kharcha"]);

		declineInstall("/app/kharcha");
		const again = new Event("beforeinstallprompt", { cancelable: true });
		window.dispatchEvent(again);
		// Not offered, and the browser's own banner is left to the browser.
		expect(again.defaultPrevented).toBe(false);
		expect(offered).toEqual(["kharcha"]);
		stop();

		// Another section's offer still comes.
		onInstallPrompt("/app/taskline", () => offered.push("taskline"));
		window.dispatchEvent(new Event("beforeinstallprompt", { cancelable: true }));
		expect(offered).toEqual(["kharcha", "taskline"]);
	});

	it("reads a stored refusal that isn't a list as none, and survives storage that refuses", () => {
		const { window } = browser();
		const items = storage();
		items.set("app-install-declined", "{not json");
		const offered: string[] = [];
		onInstallPrompt("/apps", () => offered.push("apps"));
		window.dispatchEvent(new Event("beforeinstallprompt", { cancelable: true }));
		expect(offered).toEqual(["apps"]);

		storage({ refuse: true });
		expect(() => declineInstall("/apps")).not.toThrow();
	});
});
