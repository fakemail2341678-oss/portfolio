import { fn } from "storybook/test";
import type {
	DiscoverPageData,
	SearchPageData,
	SearchSuggestData,
} from "../../../../src/features/marquee/search/types";

// Stand-ins for src/functions/marquee/search.ts: the catalogue isn't configured in the workshop.
export const getMarqueeSearch = fn(async (): Promise<SearchPageData> => ({ configured: false })).mockName(
	"getMarqueeSearch",
);
export const getMarqueeSuggest = fn(async (): Promise<SearchSuggestData> => ({ imageBase: "", hits: [] })).mockName(
	"getMarqueeSuggest",
);
export const recordMarqueeSearch = fn(async (): Promise<void> => undefined).mockName("recordMarqueeSearch");
export const getMarqueeDiscover = fn(async (): Promise<DiscoverPageData> => ({ configured: false })).mockName(
	"getMarqueeDiscover",
);
