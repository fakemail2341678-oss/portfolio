/** One changed field of a row, as the products' activity entries record it (decision 0312). */
export type FieldChange<V> = { field: string; from: V | null; to: V };

/**
 * The fields of `after` whose value differs from `before`'s, each as `{ field, from, to }`
 * (decision 0312: Taskline's task history and Kharcha's thread lines wrote this twice).
 * A field `after` leaves `undefined` did not change; a field `before` lacks was `null`.
 * Values compare by value (JSON), so two lists holding the same items are equal.
 */
export function changedFields<V>(before: object, after: Readonly<Record<string, V | undefined>>): FieldChange<V>[] {
	const old = before as Readonly<Record<string, V | undefined>>;
	return Object.entries(after).flatMap(([field, to]) =>
		to === undefined || JSON.stringify(old[field] ?? null) === JSON.stringify(to)
			? []
			: [{ field, from: old[field] ?? null, to }],
	);
}
