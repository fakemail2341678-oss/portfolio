import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { MAIN_CONTENT } from "@/components/layout/skip-link";
import { formatNumber } from "@/lib/i18n/intl";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import { CatalogUnconfigured } from "../../home/components/catalog-unconfigured-panel";
import { POSTER_SIZES, toPosterItem } from "../../home/components/title-rail";
import type { HubTitle } from "../../home/types";
import { PosterCard } from "../../kit/components/title-card";
import { TmdbImage } from "../../kit/components/tmdb-image";
import { tmdbImage } from "../../kit/lib/image";
import { CardListToggle } from "../../library/components/save-button";
import { marqueeLinks } from "../../links";
import { marqueeCollectionQueryOptions, marqueeCuratedQueryOptions } from "../../queries";
import { INSET } from "./title-section";

const route = getRouteApi("/_marquee/app/marquee/collection/$id");
const curatedRoute = getRouteApi("/_marquee/app/marquee/c/$slug");

function CollectionContent({
	name,
	overview,
	backdrop,
	imageBase,
	parts,
	count,
	heading,
	numbered,
}: {
	name: string;
	overview: string;
	backdrop: string | null;
	imageBase: string;
	parts: ReadonlyArray<HubTitle>;
	count: string;
	heading: string;
	/** A franchise's films are parts; a curated list's titles are only in the admin's order. */
	numbered: boolean;
}) {
	return (
		<>
			<div className="bg-pd-mask">
				<div className="relative mx-auto w-full max-w-[max(24rem,calc((100dvh-16rem)*16/9))]">
					<TmdbImage
						image={tmdbImage(imageBase, backdrop, "backdrop")}
						alt=""
						label={name}
						aspect="backdrop"
						sizes="100vw"
						priority
					/>
				</div>
			</div>
			<header className={cn(INSET, "flex flex-col gap-2 bg-pd-mask pt-4 pb-6")}>
				<h1 className="pd-display text-balance text-pd-title leading-none [&:lang(ne)]:leading-[1.2]">{name}</h1>
				<p className="text-pd-muted text-sm">{count}</p>
			</header>
			<div className="flex flex-col gap-8 pt-8 pb-12">
				{overview ? <p className={cn(INSET, "max-w-prose text-base leading-relaxed")}>{overview}</p> : null}
				<section aria-labelledby="collection-parts" className={cn(INSET, "flex flex-col gap-4")}>
					<h2 id="collection-parts" className="pd-display text-pd-head font-bold">
						{heading}
					</h2>
					<ol
						className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6"
						data-testid="collection-parts"
					>
						{parts.map((part, index) => (
							<li key={`${part.media}:${part.id}`} className="flex flex-col gap-1">
								{numbered ? (
									<span className="text-pd-muted text-xs tabular-nums">
										{m.marquee_collection_part({ number: formatNumber(index + 1) })}
									</span>
								) : null}
								<PosterCard
									item={toPosterItem(part, imageBase)}
									link={marqueeLinks.title(part.media, part.id, part.slug)}
									sizes={POSTER_SIZES}
									action={<CardListToggle title={{ media: part.media, id: part.id, title: part.title }} />}
								/>
							</li>
						))}
					</ol>
				</section>
			</div>
		</>
	);
}

/** A franchise (PLAN Task 63): its titles in release order, the ones still to come last. */
export function MarqueeCollectionPage() {
	const { id } = route.useParams();
	const { data } = useSuspenseQuery(marqueeCollectionQueryOptions(getLocale(), Number(id)));
	return (
		<main {...MAIN_CONTENT} className="flex flex-1 flex-col outline-none" data-testid="marquee-collection">
			{data.configured ? (
				<CollectionContent
					name={data.collection.name}
					overview={data.collection.overview}
					backdrop={data.collection.backdrop}
					imageBase={data.imageBase}
					parts={data.parts}
					count={m.marquee_collection_count({ count: formatNumber(data.parts.length) })}
					heading={m.marquee_collection_in_order()}
					numbered
				/>
			) : (
				<>
					<h1 className="sr-only">{m.marquee_catalog_unconfigured()}</h1>
					<CatalogUnconfigured />
				</>
			)}
		</main>
	);
}

/** A collection the admin put together (decision 0242): its titles in the admin's order. */
export function MarqueeCuratedPage() {
	const { slug } = curatedRoute.useParams();
	const { data } = useSuspenseQuery(marqueeCuratedQueryOptions(getLocale(), slug));
	return (
		<main {...MAIN_CONTENT} className="flex flex-1 flex-col outline-none" data-testid="marquee-curated">
			{data.configured ? (
				<CollectionContent
					name={data.collection.name}
					overview={data.collection.description}
					backdrop={data.collection.backdrop}
					imageBase={data.imageBase}
					parts={data.parts}
					count={m.marquee_curated_count({ count: formatNumber(data.parts.length) })}
					heading={m.marquee_curated_titles()}
					numbered={false}
				/>
			) : (
				<>
					<h1 className="sr-only">{m.marquee_catalog_unconfigured()}</h1>
					<CatalogUnconfigured />
				</>
			)}
		</main>
	);
}
