/**
 * A server function's call and answer as they cross HTTP (G33, tests/api/functions-http.test.ts):
 * Start sends `{ data }` in seroval's cross-JSON form (the POST body, or `?payload=` on a GET) and
 * answers in it. This writes and reads the plain values a test needs (strings, numbers, booleans,
 * null, arrays and objects) and the app's errors (the `$TSR/t/app-error` plugin node); any other
 * node reads as `{ $node: <its tag> }`, which no assertion takes for a value.
 */

/** The JSON-like values a test sends. */
export type WireValue = string | number | boolean | null | WireValue[] | { [key: string]: WireValue };

type WireNode = { t: number; i?: number; s?: unknown; a?: WireNode[]; p?: { k: string[]; v: WireNode[] }; o?: number };

/** seroval's constants (`t: 2`): null, undefined, true, false. */
const CONSTANTS = [null, undefined, true, false] as const;

/** A JSON-like value as seroval's cross-JSON node tree. */
function toNode(value: WireValue, ids: { next: number }): WireNode {
	if (value === null) return { t: 2, s: 0 };
	if (typeof value === "boolean") return { t: 2, s: value ? 2 : 3 };
	if (typeof value === "number") return { t: 0, s: value };
	if (typeof value === "string") return { t: 1, s: JSON.stringify(value).slice(1, -1).replaceAll("<", "\\x3C") };
	const i = ids.next++;
	if (Array.isArray(value)) return { t: 9, i, a: value.map((item) => toNode(item, ids)), o: 0 };
	const keys = Object.keys(value);
	return { t: 10, i, p: { k: keys, v: keys.map((key) => toNode(value[key] ?? null, ids)) }, o: 0 };
}

/** The payload Start's client sends for `data` (undefined: no data), as the JSON text it posts. */
export function encodePayload(data: WireValue | undefined): string {
	const ids = { next: 1 };
	const payload: WireNode =
		data === undefined
			? { t: 10, i: 0, p: { k: [], v: [] }, o: 0 }
			: { t: 10, i: 0, p: { k: ["data"], v: [toNode(data, ids)] }, o: 0 };
	return JSON.stringify({ t: payload, f: 127, m: [] });
}

/** Undoes seroval's string escapes (`\x3C`, `\"`, `\n`, `\u…`). */
const unescapeText = (text: string): string =>
	text.replace(/\\(x[0-9a-fA-F]{2}|u[0-9a-fA-F]{4}|.)/g, (_, code: string) => {
		if (code.length > 1) return String.fromCharCode(Number.parseInt(code.slice(1), 16));
		return (
			({ n: "\n", r: "\r", t: "\t", b: "\b", f: "\f", v: "\v", "0": "\0" } as Record<string, string>)[code] ?? code
		);
	});

/** A decoded answer: plain values, the app's errors as `{ $error: {...} }`, anything else `{ $node }`. */
export type Decoded = unknown;

/** A node of an answer as a plain value. */
export function decodeNode(node: unknown): Decoded {
	if (typeof node !== "object" || node === null) return node;
	const { t, s, a, p } = node as WireNode & { c?: string };
	if (t === 0) return s;
	if (t === 1) return unescapeText(String(s));
	if (t === 2) return CONSTANTS[Number(s)];
	if (t === 9) return (a ?? []).map(decodeNode);
	if (t === 10 && p) return Object.fromEntries(p.k.map((key, index) => [key, decodeNode(p.v[index])]));
	if (t === 25) {
		const { c } = node as { c?: string };
		const inner = decodeNode((s as { v?: unknown } | undefined)?.v);
		return c === "$TSR/t/app-error" ? { $error: inner } : { $plugin: c, value: inner };
	}
	return { $node: t };
}

/** The app error an answer carries (`{ error: AppError }`), or undefined. */
export function answeredError(decoded: Decoded): Record<string, unknown> | undefined {
	if (typeof decoded !== "object" || decoded === null || !("error" in decoded)) return undefined;
	const { error } = decoded as { error: unknown };
	if (typeof error === "object" && error !== null && "$error" in error) {
		return (error as { $error: Record<string, unknown> }).$error;
	}
	return undefined;
}
