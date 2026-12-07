import { fn } from "storybook/test";
import type { Public__Pascal__Card, Public__Pascal__Page } from "../../../src/features/__name__/schema";

const sample: Public__Pascal__Card = {
	slug: "sample-item",
{{#localized}}
	title: { en: "Sample item", ne: "नमुना वस्तु" },
	summary: { en: "A summary of the sample item.", ne: "" },
{{/localized}}
{{^localized}}
	title: "Sample item",
	summary: "A summary of the sample item.",
{{/localized}}
	updatedAt: "2026-01-12T15:30:00.000Z",
};

// Stand-ins for src/functions/__name__-public.ts.
export const listPublic__Pascal__ = fn(
	async (): Promise<Public__Pascal__Page> => ({ items: [sample], total: 1, page: 1, pageCount: 1 }),
).mockName("listPublic__Pascal__");
export const getPublic__Pascal__ = fn(async (): Promise<Public__Pascal__Card> => sample).mockName("getPublic__Pascal__");
