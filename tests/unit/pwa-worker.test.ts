import { describe, expect, it } from "vitest";
import { workerCaches } from "@/lib/pwa/caches";
import { appWorker } from "@/server/pwa/worker";

/**
 * A section's service worker with a build (decisions 0470, 0471 and 0472), run against stand-ins
 * for `self`, the Cache API and the network: pages network first, saved, and the saved copy or the
 * offline page without a network; hashed files cache first; a new build waiting for the page's
 * word; its fixed files (Chaal's engine, pieces and sounds) from the cache, a part of one too; the
 * reads it names kept and answered offline; nothing else of the server's touched.
 */

const ORIGIN = "https://app.example";
const SCOPE = "/app/chaal";
const BUILD = "b1";
const READ_ID = "a".repeat(64);
const ENGINE = "/app/chaal/engine/stockfish.js";
const OFFLINE = "<p>offline</p>";
const NAMES = workerCaches(SCOPE, BUILD);

type Stored = Map<string, Response>;
const keyOf = (request: string | Request) => new URL(typeof request === "string" ? request : request.url, ORIGIN).href;

/** What the server answers at a path, where it differs from a 200 text answer naming the path. */
type Answer = { status?: number; headers?: Record<string, string>; body?: string };

/** A request as the browser makes it, `mode: "navigate"` included (Node's `Request` refuses that mode). */
const requestOf = (path: string, { method = "GET", mode = "cors", headers = {} as Record<string, string> } = {}) =>
	Object.defineProperty(new Request(new URL(path, ORIGIN), { method, headers }), "mode", { value: mode });

function startWorker() {
	const stores = new Map<string, Stored>();
	let online = true;
	const fetched: string[] = [];
	const answers = new Map<string, Answer>();
	const network = async (request: string | Request) => {
		const url = keyOf(request);
		fetched.push(url);
		if (!online) throw new TypeError("Failed to fetch");
		const answer = answers.get(new URL(url).pathname) ?? {};
		const response = new Response(answer.body ?? `from the network: ${new URL(url).pathname}`, {
			status: answer.status ?? 200,
			headers: answer.headers ?? { "content-type": "text/plain" },
		});
		// A same-origin answer of the browser's fetch is "basic"; one made in Node is "default".
		return Object.defineProperty(response, "type", { value: "basic" });
	};
	const cacheOf = (name: string) => {
		const store = stores.get(name) ?? new Map<string, Response>();
		stores.set(name, store);
		return {
			add: async (request: string) => {
				store.set(keyOf(request), await network(request));
			},
			put: async (request: string | Request, response: Response) => {
				store.set(keyOf(request), response);
			},
			match: async (request: string | Request) => store.get(keyOf(request))?.clone(),
			delete: async (request: string | Request) => store.delete(keyOf(request)),
			keys: async () => [...store.keys()].map((url) => new Request(url)),
		};
	};
	const caches = {
		open: async (name: string) => cacheOf(name),
		keys: async () => [...stores.keys()],
		delete: async (name: string) => stores.delete(name),
	};
	const handlers = new Map<string, (event: object) => void>();
	const lifecycle = { skippedWaiting: 0, claimed: 0, preloadEnabled: false };
	const self = {
		addEventListener: (type: string, handler: (event: object) => void) => handlers.set(type, handler),
		skipWaiting: () => {
			lifecycle.skippedWaiting += 1;
		},
		location: new URL(`${ORIGIN}${SCOPE}/sw.js`),
		registration: {
			scope: `${ORIGIN}${SCOPE}`,
			navigationPreload: {
				enable: async () => {
					lifecycle.preloadEnabled = true;
				},
			},
		},
		clients: {
			claim: async () => {
				lifecycle.claimed += 1;
			},
		},
	};
	const script = appWorker({
		scope: SCOPE,
		build: BUILD,
		assets: "/assets/",
		shell: ["/assets/entry.js"],
		fixed: [ENGINE],
		serverFns: "/_serverFn/",
		reads: [READ_ID],
		offline: OFFLINE,
	});
	new Function("self", "caches", "fetch", script)(self, caches, network);

	/** Dispatches an event and waits for what it asked the worker to wait on. */
	const dispatch = async (type: string, event: object = {}) => {
		const waits: Array<Promise<unknown>> = [];
		handlers.get(type)?.({ ...event, waitUntil: (promise: Promise<unknown>) => waits.push(promise) });
		await Promise.all(waits);
	};
	/** A request from a page: the worker's answer, or null when it leaves the request to the network. */
	const send = async (request: Request, preloadResponse?: Promise<Response>) => {
		const answer: { response?: Promise<Response> } = {};
		const waits: Array<Promise<unknown>> = [];
		handlers.get("fetch")?.({
			request,
			preloadResponse,
			respondWith: (response: Promise<Response>) => {
				answer.response = response;
			},
			waitUntil: (promise: Promise<unknown>) => waits.push(promise),
		});
		const response = answer.response ? await answer.response : null;
		await Promise.all(waits);
		return response;
	};
	/** A GET from a page's script. */
	const get = (path: string, headers: Record<string, string> = {}) => send(requestOf(path, { headers }));
	/** A navigation to a page, answered by navigation preload when `preload` is given. */
	const open = (path: string, preload?: Response) =>
		send(requestOf(path, { mode: "navigate" }), preload && Promise.resolve(preload));
	return {
		dispatch,
		send,
		get,
		open,
		stores,
		fetched,
		answers,
		lifecycle,
		/** The URLs a cache holds, in the order they were saved. */
		saved: (name: string) => [...(stores.get(name)?.keys() ?? [])],
		goOffline: () => {
			online = false;
		},
		goOnline: () => {
			online = true;
		},
	};
}

/** A page's HTML answer, as the server sends it. */
const HTML = { "content-type": "text/html; charset=utf-8" };

describe("a section's worker with a build", () => {
	it("answers a page from the network and saves it; offline, the saved copy, else the offline page (decision 0470)", async () => {
		const worker = startWorker();
		worker.answers.set(`${SCOPE}/play`, { headers: HTML, body: "<h1>Play</h1>" });
		expect(await (await worker.open(`${SCOPE}/play`))?.text()).toBe("<h1>Play</h1>");
		expect(worker.saved(NAMES.pages)).toEqual([`${ORIGIN}${SCOPE}/play`]);

		worker.goOffline();
		expect(await (await worker.open(`${SCOPE}/play`))?.text()).toBe("<h1>Play</h1>");
		const never = await worker.open(`${SCOPE}/puzzles`);
		// 200: only the worker serves it, and a 503 put an error in the console of every page viewed offline.
		expect(never?.status).toBe(200);
		expect(await never?.text()).toBe(OFFLINE);
		expect(never?.headers.get("content-type")).toBe("text/html; charset=utf-8");
		expect(never?.headers.get("cache-control")).toBe("no-store");
		expect(never?.headers.get("content-security-policy")).toContain("default-src 'none'");
	});

	it("takes a page from navigation preload when there is one, without a second request", async () => {
		const worker = startWorker();
		const preloaded = Object.defineProperty(new Response("<h1>Preloaded</h1>", { headers: HTML }), "type", {
			value: "basic",
		});
		expect(await (await worker.open(`${SCOPE}/play`, preloaded))?.text()).toBe("<h1>Preloaded</h1>");
		expect(worker.fetched).toEqual([]);
		expect(worker.saved(NAMES.pages)).toEqual([`${ORIGIN}${SCOPE}/play`]);
	});

	it("shows a working server's error as it is, and saves only a whole HTML page the server lets it keep", async () => {
		const worker = startWorker();
		worker.answers.set(`${SCOPE}/broken`, { status: 500, headers: HTML, body: "<h1>Error</h1>" });
		worker.answers.set(`${SCOPE}/private`, { headers: { ...HTML, "cache-control": "private, no-store" } });
		worker.answers.set(`${SCOPE}/data`, { headers: { "content-type": "application/json" }, body: "{}" });
		expect((await worker.open(`${SCOPE}/broken`))?.status).toBe(500);
		expect((await worker.open(`${SCOPE}/private`))?.status).toBe(200);
		expect((await worker.open(`${SCOPE}/data`))?.status).toBe(200);
		expect(worker.saved(NAMES.pages)).toEqual([]);

		// Offline, none of them has a saved copy: the offline page answers each.
		worker.goOffline();
		for (const path of ["broken", "private", "data"]) {
			expect(await (await worker.open(`${SCOPE}/${path}`))?.text()).toBe(OFFLINE);
		}
	});

	it("keeps the 30 pages fetched last, and moves a page fetched again to the newest", async () => {
		const worker = startWorker();
		for (let index = 0; index < 31; index++) {
			worker.answers.set(`${SCOPE}/p${index}`, { headers: HTML });
			await worker.open(`${SCOPE}/p${index}`);
			// p0 fetched again after p1: it is newer than p1, so p1 goes first.
			if (index === 1) await worker.open(`${SCOPE}/p0`);
		}
		const pages = worker.saved(NAMES.pages);
		expect(pages).toHaveLength(30);
		expect(pages).toContain(`${ORIGIN}${SCOPE}/p0`);
		expect(pages).not.toContain(`${ORIGIN}${SCOPE}/p1`);
		expect(pages.at(-1)).toBe(`${ORIGIN}${SCOPE}/p30`);
	});

	it("answers the build's hashed files from its cache, and saves one fetched later for next time", async () => {
		const worker = startWorker();
		await worker.dispatch("install");
		await worker.get("/assets/late.js");
		expect(worker.saved(NAMES.files)).toContain(`${ORIGIN}/assets/late.js`);

		worker.goOffline();
		const fetchedBefore = worker.fetched.length;
		expect(await (await worker.get("/assets/entry.js"))?.text()).toBe("from the network: /assets/entry.js");
		expect(await (await worker.get("/assets/late.js"))?.text()).toBe("from the network: /assets/late.js");
		expect(worker.fetched).toHaveLength(fetchedBefore);
		await expect(worker.get("/assets/never.js")).rejects.toThrow("Failed to fetch");
	});

	it("doesn't save a hashed file the server failed to give", async () => {
		const worker = startWorker();
		worker.answers.set("/assets/gone.js", { status: 404 });
		expect((await worker.get("/assets/gone.js"))?.status).toBe(404);
		expect(worker.saved(NAMES.files)).toEqual([]);
	});

	it("waits for the page's word before a new build takes over (decision 0471), then takes the open pages", async () => {
		const worker = startWorker();
		await worker.dispatch("install");
		expect(worker.lifecycle.skippedWaiting).toBe(0);
		await worker.dispatch("message", { data: { type: "something-else" } });
		await worker.dispatch("message", { data: null });
		expect(worker.lifecycle.skippedWaiting).toBe(0);
		await worker.dispatch("message", { data: { type: "skip-waiting" } });
		expect(worker.lifecycle.skippedWaiting).toBe(1);

		await worker.dispatch("activate");
		expect(worker.lifecycle).toMatchObject({ claimed: 1, preloadEnabled: true });
	});

	it("leaves writes, other sites, a part of a file it doesn't fix and the server's other paths to the network", async () => {
		const worker = startWorker();
		expect(await worker.send(requestOf(`${SCOPE}/play`, { method: "POST", mode: "navigate" }))).toBeNull();
		expect(await worker.send(requestOf(`/_serverFn/${READ_ID}`, { method: "POST" }))).toBeNull();
		expect(await worker.send(new Request("https://lichess.org/api/account"))).toBeNull();
		expect(await worker.get("/assets/entry.js", { range: "bytes=0-" })).toBeNull();
		expect(await worker.get("/api/health")).toBeNull();
		expect(await worker.get("/chaal/pieces/wK.svg")).toBeNull();
		expect(worker.fetched).toEqual([]);
	});

	it("saves its shell and its fixed files when it installs", async () => {
		const worker = startWorker();
		await worker.dispatch("install");
		expect([...(worker.stores.get(NAMES.files)?.keys() ?? [])].sort()).toEqual(
			[`${ORIGIN}/assets/entry.js`, `${ORIGIN}${ENGINE}`].sort(),
		);
	});

	it("answers a fixed file from its cache offline, and the part a Range asks for", async () => {
		const worker = startWorker();
		await worker.dispatch("install");
		worker.goOffline();
		const whole = await worker.get(ENGINE);
		expect(await whole?.text()).toBe(`from the network: ${ENGINE}`);

		const part = await worker.get(ENGINE, { range: "bytes=5-11" });
		expect(part?.status).toBe(206);
		expect(part?.headers.get("content-range")).toBe(`bytes 5-11/${`from the network: ${ENGINE}`.length}`);
		expect(await part?.text()).toBe("the net");

		const past = await worker.get(ENGINE, { range: "bytes=9999-" });
		expect(past?.status).toBe(416);
	});

	it("keeps the reads it names and answers them offline; other server functions go to the network untouched", async () => {
		const worker = startWorker();
		const read = `/_serverFn/${READ_ID}?payload=x`;
		expect(await (await worker.get(read))?.text()).toBe(`from the network: /_serverFn/${READ_ID}`);
		expect(worker.stores.get(NAMES.reads)?.has(`${ORIGIN}${read}`)).toBe(true);

		worker.goOffline();
		expect(await (await worker.get(read))?.text()).toBe(`from the network: /_serverFn/${READ_ID}`);
		await expect(worker.get(`/_serverFn/${READ_ID}?payload=never-read`)).rejects.toThrow("Failed to fetch");
		expect(await worker.get(`/_serverFn/${"b".repeat(64)}`)).toBeNull();
	});

	it("keeps its files, pages and reads when it activates, and drops other builds' caches", async () => {
		const worker = startWorker();
		const old = workerCaches(SCOPE, "b0");
		const other = workerCaches("/app/kharcha", "b0");
		for (const name of [NAMES.files, NAMES.pages, NAMES.reads, old.files, old.reads, other.reads]) {
			worker.stores.set(name, new Map());
		}
		await worker.dispatch("activate");
		expect([...worker.stores.keys()].sort()).toEqual([NAMES.files, NAMES.pages, NAMES.reads, other.reads].sort());
	});
});
