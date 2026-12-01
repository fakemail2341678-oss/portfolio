import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { loadDetailOr404 } from "@/lib/crud/route";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";
import { marqueeWatchQueryOptions } from "../library/queries";
import type { MarqueeType } from "../search";
import { episodeCode } from "../title/components/title-hero";

/** An answer this recent is the one a hover just loaded; an older one is an earlier visit's. */
const PRELOADED_MS = 3_000;

/**
 * Forgets an earlier visit's answer of a page that resumes (the watch page, a party), so the loader
 * reads it again: where the viewer is moved on since, and the player starts from it once, on mount.
 */
export function forgetEarlierVisit(queryClient: QueryClient, queryKey: QueryKey) {
	queryClient.removeQueries({
		queryKey,
		exact: true,
		type: "inactive",
		predicate: (query) => Date.now() - query.state.dataUpdatedAt > PRELOADED_MS,
	});
}

/**
 * The watch page's loader (the route imports it with `await import()`, 0194): the page's
 * data, and only the title the head needs.
 */
export async function loadWatchPage(
	queryClient: QueryClient,
	locale: Locale,
	params: { type: MarqueeType; id: number },
	search: { s?: number | undefined; e?: number | undefined },
): Promise<{ title: string } | undefined> {
	const options = marqueeWatchQueryOptions(locale, params.type, params.id, search.s, search.e);
	forgetEarlierVisit(queryClient, options.queryKey);
	const data = await loadDetailOr404(queryClient, options);
	if (!data.configured) return undefined;
	const { title, episode } = data;
	return {
		title: m.marquee_watch_title({
			title: episode ? `${title.title} ${episodeCode(episode.season, episode.episode)}` : title.title,
		}),
	};
}
