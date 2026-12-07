import { fn } from "storybook/test";
import type {
	ContinueRailData,
	ForYouData,
	HistoryData,
	LibraryFavouritesData,
	MarqueeViewerData,
	SavedState,
	TitleProgressData,
} from "../../../../src/features/marquee/library/types";

// Stand-ins for src/functions/marquee/library.ts: nobody is signed in to the workshop, so nothing is saved.
export const getMarqueeViewer = fn(
	async (): Promise<MarqueeViewerData> => ({
		profile: { id: "00000000-0000-4000-8000-000000000000", name: "Me", avatar: "sun", kids: false, autoplay: true },
		profiles: 1,
		isGuest: false,
		guestDeletesAt: null,
	}),
).mockName("getMarqueeViewer");
export const getMarqueeContinue = fn(async (): Promise<ContinueRailData> => ({ imageBase: "", items: [] })).mockName(
	"getMarqueeContinue",
);
export const getMarqueeTitleProgress = fn(
	async (): Promise<TitleProgressData> => ({ cta: null, share: null, episodes: [] }),
).mockName("getMarqueeTitleProgress");
export const setMarqueeProgress = fn(async () => ({ saved: true })).mockName("setMarqueeProgress");
export const setMarqueeWatched = fn(async () => ({ ok: true as const })).mockName("setMarqueeWatched");
export const removeMarqueeContinue = fn(async () => ({ ok: true as const })).mockName("removeMarqueeContinue");
export const rewatchMarqueeTitle = fn(async () => ({ ok: true as const })).mockName("rewatchMarqueeTitle");
export const importMarqueeProgress = fn(async () => ({ imported: 0 })).mockName("importMarqueeProgress");
export const getMarqueeSaved = fn(
	async (): Promise<SavedState> => ({ watchlist: [], favourite: [], people: [], likes: [], dislikes: [] }),
).mockName("getMarqueeSaved");
export const setMarqueeListed = fn(async () => ({ ok: true as const })).mockName("setMarqueeListed");
export const setMarqueePersonFavourite = fn(async () => ({ ok: true as const })).mockName("setMarqueePersonFavourite");
export const rateMarqueeTitle = fn(async () => ({ ok: true as const })).mockName("rateMarqueeTitle");
export const getMarqueeLibrary = fn(
	async (): Promise<LibraryFavouritesData> => ({
		imageBase: "",
		titles: [],
		page: 1,
		pageCount: 1,
		total: 0,
		people: [],
	}),
).mockName("getMarqueeLibrary");
export const getMarqueeHistory = fn(
	async (): Promise<HistoryData> => ({ imageBase: "", days: [], page: 1, hasMore: false }),
).mockName("getMarqueeHistory");
export const removeMarqueeHistory = fn(async () => ({ ok: true as const })).mockName("removeMarqueeHistory");
export const deleteMarqueeHistory = fn(async () => ({ ok: true as const })).mockName("deleteMarqueeHistory");
export const getMarqueeForYou = fn(
	async (): Promise<ForYouData> => ({ imageBase: "", because: null, people: null, episodes: null }),
).mockName("getMarqueeForYou");
