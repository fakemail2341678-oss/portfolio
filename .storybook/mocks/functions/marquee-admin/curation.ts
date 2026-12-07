import { fn } from "storybook/test";
import type {
	AdminBillboard,
	AdminCollection,
	AdminLayout,
	TitleOption,
} from "../../../../src/features/marquee/admin/schema";

// Stand-ins for src/functions/marquee-admin/curation.ts.
const billboard: AdminBillboard = {
	id: "00000000-0000-4000-8000-000000000201",
	page: "home",
	media: "movie",
	tmdbId: 550,
	title: { en: "Fight Club", ne: "फाइट क्लब" },
	tagline: { en: "Mischief. Mayhem. Soap.", ne: "" },
	startsOn: "2026-11-01",
	endsOn: "2026-11-30",
	state: "live",
	updatedAt: "1",
};
const collection: AdminCollection = {
	id: "00000000-0000-4000-8000-000000000301",
	name: { en: "Festival picks", ne: "चाडपर्वका छनोट" },
	slug: "festival-picks",
	description: { en: "", ne: "" },
	published: true,
	count: 2,
	items: [
		{ ref: "movie:550", media: "movie", tmdbId: 550, title: { en: "Fight Club", ne: "फाइट क्लब" } },
		{ ref: "tv:1396", media: "tv", tmdbId: 1396, title: { en: "Breaking Bad", ne: "ब्रेकिङ ब्याड" } },
	],
	updatedAt: "1",
	modifiedAt: "2026-11-04T10:00:00.000Z",
};
const layout: AdminLayout = {
	page: "home",
	saved: true,
	rails: [
		{ key: "top10", visible: true, label: { key: "top10" }, collection: null },
		{
			key: `c-${collection.id}`,
			visible: true,
			label: { text: collection.name.en },
			collection: { name: collection.name, published: true },
		},
		{ key: "trending", visible: true, label: { key: "trending" }, collection: null },
		{ key: "upcoming", visible: false, label: { key: "upcoming" }, collection: null },
	],
};

export const searchMarqueeTitles = fn(
	async (): Promise<TitleOption[]> => [{ ref: "movie:550", media: "movie", id: 550, title: "Fight Club", year: 1999 }],
).mockName("searchMarqueeTitles");
export const listMarqueeBillboards = fn(async (): Promise<AdminBillboard[]> => [billboard]).mockName(
	"listMarqueeBillboards",
);
export const getMarqueeBillboard = fn(async (): Promise<AdminBillboard> => billboard).mockName("getMarqueeBillboard");
export const createMarqueeBillboard = fn(async (): Promise<AdminBillboard> => billboard).mockName(
	"createMarqueeBillboard",
);
export const updateMarqueeBillboard = fn(async (): Promise<AdminBillboard> => billboard).mockName(
	"updateMarqueeBillboard",
);
export const reorderMarqueeBillboards = fn(async (): Promise<{ moved: number }> => ({ moved: 0 })).mockName(
	"reorderMarqueeBillboards",
);
export const deleteMarqueeBillboards = fn(async (): Promise<{ deleted: number }> => ({ deleted: 1 })).mockName(
	"deleteMarqueeBillboards",
);
export const listMarqueeCollections = fn(async (): Promise<AdminCollection[]> => [collection]).mockName(
	"listMarqueeCollections",
);
export const getMarqueeAdminCollection = fn(async (): Promise<AdminCollection> => collection).mockName(
	"getMarqueeAdminCollection",
);
export const createMarqueeCollection = fn(async (): Promise<AdminCollection> => collection).mockName(
	"createMarqueeCollection",
);
export const updateMarqueeCollection = fn(async (): Promise<AdminCollection> => collection).mockName(
	"updateMarqueeCollection",
);
export const deleteMarqueeCollections = fn(async (): Promise<{ deleted: number }> => ({ deleted: 1 })).mockName(
	"deleteMarqueeCollections",
);
export const getMarqueeLayout = fn(async (): Promise<AdminLayout> => layout).mockName("getMarqueeLayout");
export const setMarqueeLayout = fn(async (): Promise<AdminLayout> => layout).mockName("setMarqueeLayout");
