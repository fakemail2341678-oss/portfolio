import type { QueryClient } from "@tanstack/react-query";
import { loadDetailOr404 } from "@/lib/crud/route";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";
import { episodeCode } from "../title/components/title-hero";
import { marqueePartyQueryOptions } from "./queries";

/** The party page's loader (the route imports it with `await import()`, 0194): its data, and the title for the head. */
export async function loadPartyPage(
	queryClient: QueryClient,
	locale: Locale,
	code: string,
): Promise<{ title: string } | undefined> {
	const data = await loadDetailOr404(queryClient, marqueePartyQueryOptions(locale, code));
	if (!data.configured) return undefined;
	const { title, episode } = data.watch;
	return {
		title: m.marquee_party_title({
			title: episode ? `${title.title} ${episodeCode(episode.season, episode.episode)}` : title.title,
		}),
	};
}
