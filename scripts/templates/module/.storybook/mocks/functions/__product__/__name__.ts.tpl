import { fn } from "storybook/test";
import type {
	__Pascal__Item,
	__Pascal__Paged,
} from "../../../../src/features/__product__/__name__/schema";

const sample: __Pascal__Item = {
	id: "0190a6f2-3c4d-7e5f-8a6b-9c0d1e2f3a4b",
	title: "Sample row",
	notes: "Notes about the sample row.",
	updatedAt: "2026-01-12T15:30:00.000Z",
};

/** Two of the caller's rows, newest change first. */
export const sample__Pascal__Rows: __Pascal__Item[] = [
	sample,
	{ id: "0190a6f2-3c4d-7e5f-8a6b-9c0d1e2f3a4c", title: "Another row", notes: "", updatedAt: "2026-01-11T08:00:00.000Z" },
];

// Stand-ins for src/functions/__product__/__name__.ts.
export const list__Pascal__ = fn(
	async (): Promise<__Pascal__Paged> => ({
		items: sample__Pascal__Rows,
		total: sample__Pascal__Rows.length,
		page: 1,
		pageCount: 1,
	}),
).mockName("list__Pascal__");
export const create__Pascal__ = fn(async (_options: { data: unknown }): Promise<__Pascal__Item> => sample).mockName(
	"create__Pascal__",
);
export const update__Pascal__ = fn(async (_options: { data: unknown }): Promise<__Pascal__Item> => sample).mockName(
	"update__Pascal__",
);
export const delete__Pascal__ = fn(async () => ({ deleted: 1 })).mockName("delete__Pascal__");
