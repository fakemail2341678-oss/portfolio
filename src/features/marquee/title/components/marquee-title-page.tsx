import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { MAIN_CONTENT } from "@/components/layout/skip-link";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import { CatalogUnconfigured } from "../../home/components/catalog-unconfigured-panel";
import { useTitleProgress } from "../../library/hooks/use-title-progress";
import { seriesShapeOf } from "../../library/lib/progress";
import { marqueeLinks } from "../../links";
import { marqueeTitleQueryOptions } from "../../queries";
import { titleRouteParams } from "../../search";
import { useRememberViewed } from "../../search/hooks/use-remember-viewed";
import type { TitlePageData } from "../types";
import { Episodes, NewEpisodeBanner } from "./episodes-section";
import { Gallery } from "./gallery";
import { TitleHero } from "./title-hero";
import {
	CastRail,
	ExternalLinks,
	FranchiseBanner,
	INSET,
	KeyCrew,
	PosterRail,
	Reviews,
	TitleDetails,
	Videos,
	WhereToWatch,
} from "./title-section";

const route = getRouteApi("/_marquee/app/marquee/$type/$id/");

function TitleContent({ data }: { data: Extract<TitlePageData, { configured: true }> }) {
	const { title, imageBase } = data;
	useRememberViewed({
		media: title.media,
		id: title.id,
		slug: title.slug,
		name: title.title,
		picture: title.poster,
		imageBase,
	});
	const shape =
		title.media === "tv" ? seriesShapeOf({ seasons: data.seasons, latest: title.latest, next: title.next }) : undefined;
	const progress = useTitleProgress({ media: title.media, id: title.id, slug: title.slug }, shape);
	return (
		<>
			<TitleHero
				title={title}
				imageBase={imageBase}
				released={data.released}
				playable={data.playable}
				progress={progress}
				shape={shape}
				videos={data.videos}
			/>
			<div className="flex flex-col gap-12 pt-8 pb-12">
				<section aria-label={m.marquee_overview_heading()} className={INSET}>
					{title.overview ? (
						<p className="max-w-prose text-base leading-relaxed" data-testid="title-overview">
							{title.overview}
						</p>
					) : (
						<p className="text-pd-muted">{m.marquee_title_no_overview()}</p>
					)}
				</section>
				{title.media === "tv" && data.seasons.length ? (
					<div className="flex flex-col gap-4">
						<NewEpisodeBanner latest={title.latest} today={data.today} />
						<Episodes
							title={{ media: title.media, id: title.id, slug: title.slug }}
							seasons={data.seasons}
							imageBase={imageBase}
							progress={progress.episodes}
							shape={shape}
							playable={data.playable}
						/>
					</div>
				) : null}
				<CastRail
					cast={data.cast}
					imageBase={imageBase}
					credits={marqueeLinks.credits(title.media, title.id, title.slug)}
				/>
				<KeyCrew crew={data.crew} />
				<TitleDetails title={title} />
				<WhereToWatch providers={data.providers} imageBase={imageBase} />
				<Videos videos={data.videos} title={title.title} />
				<Gallery
					backdrops={data.gallery.backdrops}
					posters={data.gallery.posters}
					imageBase={imageBase}
					title={title.title}
					heading={m.marquee_gallery_heading()}
				/>
				<FranchiseBanner collection={title.collection} imageBase={imageBase} />
				<PosterRail
					title={m.marquee_more_like_this()}
					titles={data.recommendations}
					imageBase={imageBase}
					testId="title-recommendations"
				/>
				<PosterRail title={m.marquee_similar()} titles={data.similar} imageBase={imageBase} testId="title-similar" />
				<Reviews reviews={data.reviews} />
				<ExternalLinks links={title.links} />
			</div>
		</>
	);
}

/**
 * A title's page (decision 0235), in the plan's order: the hero and its
 * actions, the overview, a series' episodes, the cast and key crew, the details, where
 * to watch legally, videos and the gallery, the franchise, more like this and similar,
 * reviews and links. Progress and marks are Task 64's; My List, ♥ and Like are Task 67's.
 */
export function MarqueeTitlePage() {
	// The loader has already turned anything else into a 404.
	const params = titleRouteParams(route.useParams());
	const { data } = useSuspenseQuery(marqueeTitleQueryOptions(getLocale(), params?.type ?? "movie", params?.id ?? 0));
	return (
		<main {...MAIN_CONTENT} className="flex flex-1 flex-col outline-none" data-testid="marquee-title">
			{data.configured ? (
				// A new title is a new page: the browser's progress and the gallery start over.
				<TitleContent key={`${data.title.media}:${data.title.id}`} data={data} />
			) : (
				<>
					<h1 className="sr-only">{m.marquee_catalog_unconfigured()}</h1>
					<CatalogUnconfigured />
				</>
			)}
		</main>
	);
}
