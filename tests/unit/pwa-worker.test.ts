import { describe, expect, it } from "vitest";
import { workerCaches } from "@/lib/pwa/caches";
import { appWorker } from "@/server/pwa/worker";

/**
 * A section's service worker with a build (decisions 0470 and 0472), run against stand-ins for
 * `self`, the Cache API and the network: its fixed files (Chaal's engine, pieces and sounds) answer
 * from the cache, a part of one too; the reads it names are kept and answer offline; nothing else
 * of the server's is touched.
 */

const ORIGIN = "https://app.example";
const SCOPE = "/app/chaal";
const BUILD = "b1";
const READ_ID = "a".repeat(64);
const ENGINE = "/app/chaal/engine/stockfish.js";
const NAMES = workerCaches(SCOPE, BUILD);

type Stored = Map<string, Response>;
const keyOf = (request: string | Request) => new URL(typeof request === "string" ? request : request.url, ORIGIN).href;

function startWorker() {
	const stores = new Map<string, Stored>();
	let online = true;
	const fetched: string[] = [];
	const network = async (request: string | Request) => {
		const url = keyOf(request);
		fetched.push(url);
		if (!online) throw new TypeError("Failed to fetch");
		const response = new Response(`from the network: ${new URL(url).pathname}`, {
			headers: { "content-type": "text/plain" },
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
	const self = {
		addEventListener: (type: string, handler: (event: object) => void) => handlers.set(type, handler),
		skipWaiting: () => undefined,
		location: new URL(`${ORIGIN}${SCOPE}/sw.js`),
		registration: { scope: `${ORIGIN}${SCOPE}` },
		clients: { claim: async () => undefined },
	};
	const script = appWorker({
		scope: SCOPE,
		build: BUILD,
		assets: "/assets/",
		shell: ["/assets/entry.js"],
		fixed: [ENGINE],
		serverFns: "/_serverFn/",
		reads: [READ_ID],
		offline: "<p>offline</p>",
	});
	new Function("self", "caches", "fetch", script)(self, caches, network);

	/** Dispatches an event and waits for what it asked the worker to wait on. */
	const dispatch = async (type: string, event: object = {}) => {
		const waits: Array<Promise<unknown>> = [];
		handlers.get(type)?.({ ...event, waitUntil: (promise: Promise<unknown>) => waits.push(promise) });
		await Promise.all(waits);
	};
	/** A GET from a page: the worker's answer, or null when it leaves the request to the network. */
	const get = async (path: string, headers: Record<string, string> = {}) => {
		const answer: { response?: Promise<Response> } = {};
		const waits: Array<Promise<unknown>> = [];
		handlers.get("fetch")?.({
			request: new Request(`${ORIGIN}${path}`, { headers }),
			respondWith: (response: Promise<Response>) => {
				answer.response = response;
			},
			waitUntil: (promise: Promise<unknown>) => waits.push(promise),
		});
		const response = answer.response ? await answer.response : null;
		await Promise.all(waits);
		return response;
	};
	return {
		dispatch,
		get,
		stores,
		fetched,
		goOffline: () => {
			online = false;
		},
	};
}

describe("a section's worker with a build", () => {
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
