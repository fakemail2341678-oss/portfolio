import { z } from "zod";
import { isIsoDate } from "@/lib/i18n/date-only";
import { PAGE_SIZES } from "@/lib/stores/preferences";

/**
 * URL search and path params: the schemas every list page's URL is built from.
 *
 * A list page's search schema combines these, the same schema validates the
 * server function's input, and the server answers with a `Paged<T>` (./paging.ts).
 * The frontend pieces (<DataTable sort>, <Pagination>, <SearchLink>, <FilterBar>)
 * read and write exactly these params. Shape of a filter URL (identical with and
 * without JavaScript, because a plain GET <form> produces exactly this):
 *
 *   /admin/test-crud?q=momo&status=draft&tags=food&tags=nepal&priceMin=100&from=2026-01-01&sort=-price&page=2
 *
 * - arrays are repeated keys, never JSON;
 * - empty values (an unfilled form field) mean "not set";
 * - every param is forgiving (`.catch`): a hand-edited or stale URL is corrected
 *   to the default instead of failing the page.
 */

/**
 * A value the router read as JSON from a link or a form without JavaScript (`?q=2026`, `?q=true`)
 * back to the text that was typed. The router quotes the strings it writes itself, so only
 * these arrive as numbers, booleans or null.
 */
export const asTyped = (value: unknown) =>
	typeof value === "number" || typeof value === "boolean" || value === null ? String(value) : value;

/** `?q=` free-text search (trimmed, at most `max` characters, "" when absent). */
export const searchParam = (max = 80) => z.preprocess(asTyped, z.string().trim().max(max).default("")).catch("");

/**
 * `?after=` where a feed's page starts (the cursor contract, `feedSchema`): an opaque cursor the
 * server made (base64url), absent for the first page. Anything else is the first page too.
 */
export const cursorParam = () =>
	z
		.preprocess(
			asTyped,
			z
				.string()
				.regex(/^[\w-]{1,400}$/)
				.optional(),
		)
		.catch(undefined);

/** `?page=` 1-based page number. */
export const pageParam = (max = 10_000) => z.coerce.number().int().min(1).max(max).default(1).catch(1);

/**
 * `?pageSize=` one of `sizes` (PAGE_SIZES, or the one size of a card grid); optional, so the route
 * can fall back to the saved table preference.
 */
export const pageSizeParam = (sizes: ReadonlyArray<number> = PAGE_SIZES) =>
	z.coerce
		.number()
		.refine((value) => sizes.includes(value))
		.optional()
		.catch(undefined);

/** A page size the server accepts, one of `sizes` (the resolved value sent to list server functions). */
export const resolvedPageSize = (sizes: ReadonlyArray<number> = PAGE_SIZES) =>
	z.coerce.number().refine((value) => sizes.includes(value));

/**
 * `?sort=` or any enum param: one of `values`, `fallback` when absent or invalid.
 * Sort values are a field name for ascending and `-field` for descending
 * (what <DataTable> columns' `sort` produce).
 */
export const enumParam = <const T extends readonly [string, ...string[]]>(values: T, fallback: T[number]) =>
	z.enum(values).default(fallback).catch(fallback);

/** "" / null from a submitted-but-empty form field means "not set". */
const blankToUndefined = (value: unknown) => (value === "" || value === null ? undefined : value);

/**
 * A multi-value param (`?tags=a&tags=b`): always an array, de-duplicated, at most
 * `max` items. Accepts one value, repeated keys, or a JSON array (old links).
 * Invalid items are dropped; the rest are kept.
 */
export const arrayParam = <T extends z.ZodType<string>>(item: T, { max = 20 }: { max?: number } = {}) =>
	z
		.preprocess((value) => {
			const raw = value === undefined || value === "" ? [] : Array.isArray(value) ? value : [value];
			// Scalars only: String() of an object from the URL can throw (`?tags={"toString":{}}`), past `.catch`.
			const scalars = raw
				.filter((entry) => entry === null || ["string", "number", "boolean"].includes(typeof entry))
				.map(String);
			const valid = scalars.filter((entry) => item.safeParse(entry).success);
			return [...new Set(valid)].slice(0, max);
		}, z.array(item))
		// Optional in links (absent = []), always an array once parsed.
		.default(() => [])
		.catch(() => []);

/** An optional number (`?priceMin=100`), within [min, max]; anything else is "not set". */
export const numberParam = ({ min = 0, max = Number.MAX_SAFE_INTEGER }: { min?: number; max?: number } = {}) =>
	z.preprocess(blankToUndefined, z.coerce.number().finite().min(min).max(max).optional()).catch(undefined);

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * An optional calendar date (`?from=2026-09-01`, what <input type="date"> submits). Only a day
 * that exists: `Date.parse` rolls 2026-02-31 over to March, and Postgres refuses it.
 */
export const dateParam = () =>
	z.preprocess(blankToUndefined, z.string().regex(DATE_ONLY).refine(isIsoDate).optional()).catch(undefined);

/** An optional yes/no filter (`?hasImage=true|false`); absent means "any". */
export const booleanParam = () =>
	z
		.preprocess(
			(value) => (value === "true" || value === true ? true : value === "false" || value === false ? false : undefined),
			z.boolean().optional(),
		)
		.catch(undefined);

/**
 * Route `params.parse` with a Zod schema: the parsed params, or `false` so the
 * route doesn't match (the request then gets the localized 404, with status 404).
 *
 *   params: { parse: (raw) => parseParams(z.object({ id: z.uuid() }), raw) },
 */
export function parseParams<T extends z.ZodType<Record<string, unknown>>>(
	schema: T,
	raw: Record<string, string>,
): z.output<T> | false {
	const result = schema.safeParse(raw);
	return result.success ? result.data : false;
}
