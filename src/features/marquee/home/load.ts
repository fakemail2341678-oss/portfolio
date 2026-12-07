import type { QueryClient } from "@tanstack/react-query";
import { ensureQuery } from "@/lib/query";
import type { Locale } from "@/paraglide/runtime";
import { marqueePageQueryOptions, marqueeRailQueryOptions } from "../queries";
import type { MarqueePage } from "../search";

/**
 * The home's and the hubs' loader (routes import it with `await import()`, 0194):
 * awaits the billboard and the first rails, then every later rail at once, so the
 * server's HTML holds every rail (decision 0332; a rail TMDB can't answer is left to its
 * box, which says so). It returns nothing: the head needs no data, and the billboard
 * preloads its own first picture (decision 0245).
 */
export async function loadMarqueePage(
	queryClient: QueryClient,
	locale: Locale,
	page: MarqueePage,
	signedIn = false,
): Promise<void> {
	const data = await ensureQuery(queryClient, marqueePageQueryOptions(locale, page));
	// The home's Continue watching (decision 0236) and personal rails (decision 0240) render on the server
	// for a session; a failure only leaves one out.
	if (signedIn && page === "home" && data.configured) {
		const { marqueeContinueQueryOptions, marqueeForYouQueryOptions } = await import("../library/queries");
		await Promise.all([
			ensureQuery(queryClient, marqueeContinueQueryOptions(locale)).catch(() => undefined),
			ensureQuery(queryClient, marqueeForYouQueryOptions(locale)).catch(() => undefined),
		]);
	}
	if (!data.configured) return;
	await Promise.all(
		data.rails
			.filter((rail) => rail.titles === undefined)
			.map((rail) => ensureQuery(queryClient, marqueeRailQueryOptions(locale, page, rail.id)).catch(() => undefined)),
	);
}
