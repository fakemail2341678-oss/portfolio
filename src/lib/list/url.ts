import { defaultStringifySearch, parseSearchWith } from "@tanstack/react-router";

/**
 * Router search serialization (src/router.tsx): the defaults, except that
 * arrays of plain values become repeated keys (`tags=a&tags=b`), the format
 * HTML forms submit. Parsing already reads repeated keys as arrays.
 */
export function stringifySearch(search: Record<string, unknown>): string {
	const arrays: Array<[string, unknown[]]> = [];
	const rest: Record<string, unknown> = {};
	for (const [key, value] of Object.entries(search)) {
		const plain =
			Array.isArray(value) &&
			value.every((item) => typeof item === "string" || typeof item === "number" || typeof item === "boolean");
		if (plain) arrays.push([key, value]);
		else rest[key] = value;
	}
	const params = new URLSearchParams(defaultStringifySearch(rest));
	for (const [key, values] of arrays) for (const value of values) params.append(key, String(value));
	const query = params.toString();
	return query ? `?${query}` : "";
}

/** What can start a JSON value in a URL (TanStack Router's own test, so plain words skip JSON.parse). */
const JSON_START = /^(?:\s|["[{\d-]|fa|nu|tr)/;

/**
 * JSON.parse, except for a number that doesn't give back its own text: `1.50`, `1e3`, `-0` or
 * ` 12` stay the string they were. A single value of a multi-value filter (`?tags=1.50`, from a
 * link or a form without JavaScript) is read alone, and parsed it came back as "1.5" (found by
 * tests/unit/list-properties.test.ts, Part 9 Task 123). A string the router wrote is quoted, so
 * it reads back the same either way.
 */
function exactJson(text: string): unknown {
	if (!JSON_START.test(text)) throw new SyntaxError("not JSON");
	const value: unknown = JSON.parse(text);
	if (typeof value === "number" && String(value) !== text) throw new SyntaxError("not the same number");
	return value;
}

/** The router's search parser: JSON values in the URL, as TanStack Router reads them, numbers kept exact. */
export const parseSearch = parseSearchWith(exactJson);

/**
 * The search patch for a filter form: every named control becomes a key, with
 * repeated names collected into arrays and empty values removed (undefined, so
 * the key disappears from the URL). Mirrors what the browser submits without JS.
 */
export function formSearchPatch(form: HTMLFormElement, { exclude = [] }: { exclude?: ReadonlyArray<string> } = {}) {
	const names = new Set<string>();
	for (const element of Array.from(form.elements)) {
		const name = (element as HTMLInputElement).name;
		if (name && !exclude.includes(name)) names.add(name);
	}
	const data = new FormData(form);
	const patch: Record<string, unknown> = {};
	for (const name of names) {
		const values = data.getAll(name).filter((value): value is string => typeof value === "string" && value !== "");
		// Checkboxes, or several controls of one name (a select per custom field, all `cf`), make a list.
		const named = Array.from(form.elements).filter((element) => (element as HTMLInputElement).name === name);
		const multiple = named.length > 1 || named.some((element) => (element as HTMLInputElement).type === "checkbox");
		patch[name] = multiple ? values : values[0];
	}
	return patch;
}
