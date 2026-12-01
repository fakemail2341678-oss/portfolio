import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi, Link } from "@tanstack/react-router";
import { PlayIcon, ShuffleIcon } from "lucide-react";
import { MAIN_CONTENT } from "@/components/layout/skip-link";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import { Billboard, type BillboardItem } from "../../kit/components/billboard-hero";
import { tmdbImage } from "../../kit/lib/image";
import { MARQUEE_NAME } from "../../lib/brand";
import { ContinueRail } from "../../library/components/continue-rail";
import { ForYouRails } from "../../library/components/for-you-rail";
import { ListButton } from "../../library/components/save-button";
import { marqueeLinks } from "../../links";
import { marqueePageQueryOptions } from "../../queries";
import { isMarqueeHub, type MarqueePage } from "../../search";
import { hubTitle } from "../head";
import type { BillboardSlide, HubPageData } from "../types";
import { CatalogUnconfigured } from "./catalog-unconfigured-panel";
import { StreamedRail, TitleRail } from "./title-rail";

const toBillboardItem = (slide: BillboardSlide, imageBase: string): BillboardItem => ({
	key: `${slide.media}:${slide.id}`,
	title: slide.title,
	tagline: slide.tagline,
	year: slide.year,
	runtime: slide.runtime,
	seasons: slide.seasons,
	certification: slide.certification,
	rating: slide.rating,
	backdrop: tmdbImage(imageBase, slide.backdrop, "backdrop"),
	poster: tmdbImage(imageBase, slide.poster, "poster"),
});

function PageContent({ data }: { data: Extract<HubPageData, { configured: true }> }) {
	const slides = new Map(data.billboard.map((slide) => [`${slide.media}:${slide.id}`, slide]));
	return (
		<>
			{data.billboard.length ? (
				<Billboard
					items={data.billboard.map((slide) => toBillboardItem(slide, data.imageBase))}
					actions={(item) => {
						const slide = slides.get(item.key);
						if (!slide) return null;
						const ref = { media: slide.media, id: slide.id, title: slide.title };
						// Play when a source can start it (the title page's rule), else the title's page (0244).
						return (
							<>
								{slide.playable ? (
									<Button asChild size="lg">
										<Link {...marqueeLinks.watch(slide.media, slide.id, slide.slug)} data-testid="billboard-play">
											<PlayIcon aria-hidden />
											{m.marquee_action_play()}
											<span className="sr-only">: {slide.title}</span>
										</Link>
									</Button>
								) : (
									<Button asChild size="lg">
										<Link {...marqueeLinks.title(slide.media, slide.id, slide.slug)} data-testid="billboard-details">
											{m.marquee_billboard_details()}
											<span className="sr-only">: {slide.title}</span>
										</Link>
									</Button>
								)}
								<ListButton title={ref} />
								{/* A redirect to a random title: never preloaded, or hovering would pick one. */}
								<Button asChild size="lg" variant="ghost">
									<Link {...marqueeLinks.surprise(data.page)} preload={false} data-testid="surprise-me">
										<ShuffleIcon aria-hidden />
										{/* Its icon alone on phones, so the slide's actions keep to one row in either language. */}
										<span className="max-sm:sr-only">{m.marquee_surprise_me()}</span>
									</Link>
								</Button>
							</>
						);
					}}
				/>
			) : null}
			<div className="flex flex-col gap-10 pt-8 pb-12">
				{data.page === "home" ? <ContinueRail imageBase={data.imageBase} /> : null}
				{data.page === "home" ? <ForYouRails /> : null}
				{data.rails.map((rail) =>
					rail.titles === undefined ? (
						<StreamedRail key={rail.id} page={data.page} head={rail} />
					) : (
						<TitleRail key={rail.id} head={rail} titles={rail.titles} imageBase={data.imageBase} />
					),
				)}
			</div>
		</>
	);
}

/**
 * The home and each hub (PLAN Task 62): the billboard and the rails. The billboard and
 * the first two rails come with the page; the rest stream in behind skeletons of
 * their size, so nothing moves (CLS 0).
 */
function MarqueePageView({ page }: { page: MarqueePage }) {
	const { data } = useSuspenseQuery(marqueePageQueryOptions(getLocale(), page));
	return (
		<main {...MAIN_CONTENT} className="flex flex-1 flex-col outline-none" data-testid={`marquee-page-${page}`}>
			{page === "home" ? (
				<h1 lang="en" className="sr-only">
					{MARQUEE_NAME}
				</h1>
			) : (
				<h1 className="sr-only">{hubTitle(page)}</h1>
			)}
			{/* Another hub is another page: its billboard starts at its first slide, its rails at their start. */}
			{data.configured ? <PageContent key={data.page} data={data} /> : <CatalogUnconfigured />}
		</main>
	);
}

export function MarqueeHome() {
	return <MarqueePageView page="home" />;
}

const hubRoute = getRouteApi("/_marquee/app/marquee/$hub");

export function MarqueeHubPage() {
	// The loader has already turned anything but a hub into a 404.
	const { hub } = hubRoute.useParams();
	return <MarqueePageView page={isMarqueeHub(hub) ? hub : "home"} />;
}
