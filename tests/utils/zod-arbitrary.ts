import fc from "fast-check";
import { z } from "zod";

/**
 * Inputs for fuzzing a server function (G39, tests/server/functions-fuzz.test.ts), made from its
 * Zod schema. The schema is read through Zod's own `z.toJSONSchema` (its input side: what a caller
 * sends), so the walk below only knows JSON Schema, not Zod's internals. Three kinds of input, in
 * one arbitrary:
 *
 * - **shaped:** a value of the schema's shape (types, lengths, ranges, formats, patterns, enums).
 *   Refinements a JSON Schema can't say are left out, so some of these are still refused.
 * - **one bad field:** a shaped value with one field (or item) swapped for a hostile value.
 * - **hostile:** a hostile value alone: huge strings, wrong types, prototype keys, odd Unicode,
 *   NaN and the infinities, and the values seroval carries beyond JSON (Date, Map, Set, BigInt).
 */

type JsonSchema = {
	$ref?: string;
	$defs?: Record<string, JsonSchema>;
	type?: string | string[];
	const?: unknown;
	enum?: unknown[];
	anyOf?: JsonSchema[];
	oneOf?: JsonSchema[];
	allOf?: JsonSchema[];
	properties?: Record<string, JsonSchema>;
	required?: string[];
	additionalProperties?: boolean | JsonSchema;
	propertyNames?: JsonSchema;
	items?: JsonSchema;
	prefixItems?: JsonSchema[];
	minItems?: number;
	maxItems?: number;
	minLength?: number;
	maxLength?: number;
	pattern?: string;
	format?: string;
	minimum?: number;
	maximum?: number;
	exclusiveMinimum?: number;
	exclusiveMaximum?: number;
	multipleOf?: number;
};

/** How deep `$ref`s are followed in a recursive schema before the walk stops with `null`. */
const MAX_DEPTH = 4;
/** The longest string or array a shaped value has (a schema's own maximum, when lower, wins). */
const SHAPED_LENGTH = 40;
const SHAPED_ITEMS = 4;

/** An object whose own key is `__proto__` (a literal would set the prototype instead). */
const protoKey = (): Record<string, unknown> => JSON.parse('{"__proto__":{"polluted":true},"ok":1}');

/** Values no well-behaved caller sends, each one that has broken some server somewhere. */
export const hostileValue: fc.Arbitrary<unknown> = fc.oneof(
	fc.constantFrom<unknown>(
		undefined,
		null,
		"",
		" ",
		"\u0000",
		"x".repeat(100_000),
		"😀".repeat(20_000),
		"é‮abc​﻿",
		"\uD800",
		"<script>alert(1)</script>",
		"' or 1=1 --",
		"../../etc/passwd",
		"%00%2e%2e",
		Number.NaN,
		Number.POSITIVE_INFINITY,
		Number.NEGATIVE_INFINITY,
		-0,
		Number.MAX_SAFE_INTEGER + 2,
		1e308,
		-1,
		0.5,
		true,
		[],
		{},
		[[[[[[[[[[]]]]]]]]]],
		BigInt(2) ** BigInt(70),
		new Date(Number.NaN),
		new Map([["a", 1]]),
		new Set([1]),
	),
	fc.constant(null).map(protoKey),
	fc.constant(null).map(() => ({ constructor: { prototype: { polluted: true } } })),
	fc.string({ unit: "binary", maxLength: 50 }),
	fc.double(),
	fc.integer(),
);

const clamp = (value: number | undefined, fallback: number, cap: number) => Math.min(value ?? fallback, cap);

/**
 * A shaped string for `schema` (a format, a pattern, or length bounds). No `.filter`: a filter
 * fast-check can rarely satisfy spins forever (a pattern of 86 to 88 characters, filtered by length,
 * never finished), so a value that misses a bound is sent anyway and refused as VALIDATION.
 */
function stringOf(schema: JsonSchema): fc.Arbitrary<string> {
	const minLength = schema.minLength ?? 0;
	const maxLength = Math.max(minLength, clamp(schema.maxLength, SHAPED_LENGTH, Math.max(SHAPED_LENGTH, minLength)));
	switch (schema.format) {
		case "email":
			return fc.emailAddress();
		case "uuid":
		case "guid":
			return fc.uuid();
		case "uri":
		case "url":
			return fc.webUrl();
		case "date-time":
			return fc.date({ noInvalidDate: true }).map((date) => date.toISOString());
		case "date":
			return fc.date({ noInvalidDate: true }).map((date) => date.toISOString().slice(0, 10));
	}
	if (schema.pattern) {
		// One character class repeated (`^[A-Za-z0-9_-]+$`) takes the length bounds into the pattern.
		const pattern = schema.pattern.replace(/^\^(\[[^\]]+\])[+*]\$$/, `^$1{${minLength},${maxLength}}$`);
		try {
			return fc.stringMatching(new RegExp(pattern), { maxLength: Math.max(maxLength, pattern.length) });
		} catch {
			// A pattern fast-check can't read (lookarounds, \b): fall through to length bounds.
		}
	}
	return fc.string({ unit: "grapheme", minLength, maxLength });
}

/** A shaped number for `schema`. */
function numberOf(schema: JsonSchema, integer: boolean): fc.Arbitrary<number> {
	const low = schema.exclusiveMinimum ?? schema.minimum;
	const high = schema.exclusiveMaximum ?? schema.maximum;
	if (integer) {
		const min = Math.max(Number.MIN_SAFE_INTEGER, low === undefined ? -1000 : Math.ceil(low));
		const max = Math.min(Number.MAX_SAFE_INTEGER, high === undefined ? Math.max(min, 0) + 1000 : Math.floor(high));
		return fc.integer({ min, max: Math.max(min, max) });
	}
	return fc.double({
		min: low ?? -1e6,
		max: high ?? 1e6,
		minExcluded: schema.exclusiveMinimum !== undefined,
		maxExcluded: schema.exclusiveMaximum !== undefined,
		noNaN: true,
		noDefaultInfinity: true,
	});
}

/** A shaped value for `schema`; `root` resolves `$ref`s. */
function shapedOf(schema: JsonSchema, root: JsonSchema, depth: number): fc.Arbitrary<unknown> {
	if (depth > MAX_DEPTH) return fc.constant(null);
	const next = (part: JsonSchema) => shapedOf(part, root, depth + 1);
	if (schema.$ref) {
		const target = schema.$ref === "#" ? root : root.$defs?.[schema.$ref.replace("#/$defs/", "")];
		return target ? shapedOf(target, root, depth + 1) : fc.constant(null);
	}
	if ("const" in schema) return fc.constant(schema.const);
	if (schema.enum) return fc.constantFrom(...schema.enum);
	const choices = schema.anyOf ?? schema.oneOf;
	if (choices?.length) return fc.oneof(...choices.map(next));
	if (schema.allOf?.length) {
		// Zod writes an intersection as allOf: the parts' properties together.
		const merged: JsonSchema = { type: "object", properties: {}, required: [] };
		for (const part of schema.allOf) {
			Object.assign(merged.properties ?? {}, part.properties);
			merged.required?.push(...(part.required ?? []));
		}
		return next(merged);
	}
	if (Array.isArray(schema.type)) return fc.oneof(...schema.type.map((type) => next({ ...schema, type })));
	switch (schema.type) {
		case "null":
			return fc.constant(null);
		case "boolean":
			return fc.boolean();
		case "integer":
			return numberOf(schema, true);
		case "number":
			return numberOf(schema, false);
		case "string":
			return stringOf(schema);
		case "array": {
			if (schema.prefixItems) return fc.tuple(...schema.prefixItems.map(next));
			const minLength = schema.minItems ?? 0;
			const maxLength = Math.max(minLength, clamp(schema.maxItems, SHAPED_ITEMS, SHAPED_ITEMS));
			return fc.array(schema.items ? next(schema.items) : fc.jsonValue(), { minLength, maxLength });
		}
		case "object": {
			const properties = schema.properties ?? {};
			const record = fc.record(Object.fromEntries(Object.entries(properties).map(([key, part]) => [key, next(part)])), {
				requiredKeys: (schema.required ?? []).filter((key) => key in properties),
			});
			const extra = schema.additionalProperties;
			if (typeof extra !== "object") return record;
			// A record (`z.record`): keys of its key schema, values of its value schema.
			const keys = schema.propertyNames ? stringOf(schema.propertyNames) : fc.string({ maxLength: 12 });
			return fc
				.tuple(record, fc.dictionary(keys, next(extra), { maxKeys: 3 }))
				.map(([known, more]) => ({ ...more, ...known }));
		}
	}
	return fc.jsonValue({ maxDepth: 2 });
}

/** `value` with one field or item, picked by `pick`, swapped for `bad` (`value` alone if it has none). */
function withBadField(value: unknown, bad: unknown, pick: number): unknown {
	if (Array.isArray(value) && value.length > 0) {
		const items = [...value];
		items[pick % items.length] = bad;
		return items;
	}
	if (typeof value === "object" && value !== null && !(value instanceof Date)) {
		const keys = Object.keys(value);
		if (keys.length === 0) return bad;
		const key = keys[pick % keys.length] ?? "";
		const inner = (value as Record<string, unknown>)[key];
		// Every other pick goes one level deeper, so nested fields get their turn.
		const swapped =
			pick % 2 === 1 && typeof inner === "object" && inner !== null ? withBadField(inner, bad, pick >> 1) : bad;
		return { ...value, [key]: swapped };
	}
	return bad;
}

/** The JSON Schema of a Zod schema's input side; parts JSON Schema can't say become "anything". */
export const inputJsonSchema = (schema: z.ZodType): JsonSchema =>
	z.toJSONSchema(schema, { io: "input", unrepresentable: "any", reused: "inline" }) as JsonSchema;

/** Fuzzing inputs for a function validated by `schema`, or hostile values alone when it has none. */
export function inputArbitrary(schema: z.ZodType | undefined): fc.Arbitrary<unknown> {
	if (!schema) return fc.oneof(fc.constant(undefined), hostileValue);
	const root = inputJsonSchema(schema);
	const shaped = shapedOf(root, root, 0);
	return fc.oneof(
		{ arbitrary: shaped, weight: 3 },
		{
			arbitrary: fc.tuple(shaped, hostileValue, fc.nat()).map(([value, bad, pick]) => withBadField(value, bad, pick)),
			weight: 2,
		},
		{ arbitrary: hostileValue, weight: 1 },
	);
}
