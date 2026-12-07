import { localizedUrl, seo } from "@/lib/seo";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import { MARQUEE_NAME, marqueeOgImage } from "../lib/brand";
import { MARQUEE_PATHS } from "../links";
import type { MarqueeHub, MarqueePage } from "../search";

/**
 * The home's and the hubs' heads (route options, so in every page's JavaScript: keep
 * this module small). Indexable, in the sitemap. The billboard preloads its own first
 * picture (`preloadHero`, decision 0245).
 */

const HUB_TITLES: Readonly<Record<MarqueeHub, () => string>> = {
	movies: m.marquee_hub_movies,
	series: m.marquee_hub_series,
	anime: m.marquee_hub_anime,
};

const DESCRIPTIONS: Readonly<Record<MarqueePage, () => string>> = {
	home: m.marquee_description,
	movies: m.marquee_hub_movies_description,
	series: m.marquee_hub_series_description,
	anime: m.marquee_hub_anime_description,
};

export const hubTitle = (hub: MarqueeHub) => HUB_TITLES[hub]();

const pathOf = (page: MarqueePage) => (page === "home" ? MARQUEE_PATHS.home : MARQUEE_PATHS.hub(page));

export function marqueePageHead(page: MarqueePage) {
	const path = pathOf(page);
	const description = DESCRIPTIONS[page]();
	const title = page === "home" ? m.marquee_home_title() : hubTitle(page);
	const home = localizedUrl(MARQUEE_PATHS.home, getLocale());
	const head = seo({
		title,
		siteName: MARQUEE_NAME,
		description,
		path,
		image: marqueeOgImage(),
		jsonLd:
			page === "home"
				? {
						"@type": "WebSite",
						"@id": `${home}#website`,
						name: MARQUEE_NAME,
						url: home,
						description,
						inLanguage: getLocale(),
					}
				: {
						"@type": "CollectionPage",
						name: title,
						description,
						url: localizedUrl(path, getLocale()),
						inLanguage: getLocale(),
						isPartOf: { "@id": `${home}#website` },
					},
	});
	return head;
}

/** Discover's head (Task 66): indexable; every filtered address names the bare page as canonical. */
export function marqueeDiscoverHead() {
	const home = localizedUrl(MARQUEE_PATHS.home, getLocale());
	const title = m.marquee_discover_title();
	const description = m.marquee_discover_description();
	return seo({
		title,
		siteName: MARQUEE_NAME,
		description,
		path: MARQUEE_PATHS.discover,
		image: marqueeOgImage(),
		jsonLd: {
			"@type": "CollectionPage",
			name: title,
			description,
			url: localizedUrl(MARQUEE_PATHS.discover, getLocale()),
			inLanguage: getLocale(),
			isPartOf: { "@id": `${home}#website` },
		},
	});
}
