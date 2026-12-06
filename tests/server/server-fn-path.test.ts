import { describe, expect, it } from "vitest";
import { refuseEmptyServerFnId } from "@/server/http/server-fn-path";

/**
 * src/server.ts answers a server function call with no id before TanStack Start sees it
 * (decision 0405): Start throws a plain Error for it, which answered 500.
 */
const ORIGIN = "https://site.example";
const answer = (path: string) => refuseEmptyServerFnId(new Request(`${ORIGIN}${path}`));

describe("refuseEmptyServerFnId", () => {
	it.each(["/_serverFn/", "/_serverFn//abc", "/_serverFn/?payload=1"])("answers %s with 404", (path) => {
		expect(answer(path)?.status).toBe(404);
	});

	it.each(["/", "/_serverFn", "/_serverFn/abc", "/_serverFn/abc/def", "/ne/_serverFn/", "/api/health"])(
		"lets %s through",
		(path) => {
			expect(answer(path)).toBeNull();
		},
	);
});
