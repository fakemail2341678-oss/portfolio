import { CalendarClockIcon, Share2Icon, TvIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { CertBadge, ProgressBar, RatingBadge } from "../../kit/components/title-badge";
import { formatYear } from "../../kit/components/title-card";
import { TmdbImage } from "../../kit/components/tmdb-image";
import { formatTmdbDate } from "../../kit/lib/dates";
import { preloadHero } from "../../kit/lib/hero-preload";
import { tmdbImage } from "../../kit/lib/image";
import { GENRE_LABELS } from "../../lib/genres";
import { HeartButton, ListButton, RateButtons } from "../../library/components/save-button";
import { MarkButton, PlayAction } from "../../library/components/title-progress-button";
import type { SeriesShape } from "../../library/lib/progress";
import type { TitleProgressData } from "../../library/types";
import { statusLabel } from "../labels";
import type { TitleFacts, TitleVideo } from "../types";
import { VideoDialog } from "./video-dialog";

export const episodeCode = (season: number, episode: number) =>
	m.marquee_episode_code({ season: formatNumber(season), episode: formatNumber(episode) });

/**
 * The screen: a 16:9 picture as wide as the height allows, the masks taking the rest
 * (decision 0234). 20rem leaves the top mask and the lower one, poster included, on a
 * laptop's first screen (1280×800).
 */
const SCREEN = "relative mx-auto w-full max-w-[max(24rem,calc((100dvh-20rem)*16/9))]";

const lengthOf = (title: TitleFacts) =>
	title.runtime
		? m.marquee_runtime_minutes({ minutes: formatNumber(title.runtime) })
		: title.seasons
			? title.seasons === 1
				? m.marquee_season_one()
				: m.marquee_seasons({ count: formatNumber(title.seasons) })
			: null;

/** The trailer the Trailer button opens: an official trailer or teaser, else nothing. */
export const trailerOf = (videos: ReadonlyArray<TitleVideo>) =>
	videos.find((video) => video.type === "Trailer") ?? videos.find((video) => video.type === "Teaser") ?? null;

/**
 * Where Play would be on a title not out yet (decision 0504): "Coming soon" and its date, a
 * ruled label rather than a button, so it reads as a fact. A title with no date gets none:
 * TMDB leaves many old titles undated too (0505).
 */
function ComingSoon({ date }: { date: string }) {
	return (
		<p
			className="inline-flex h-10 items-center gap-2 border border-current px-4 font-medium text-pd-ink text-sm"
			data-testid="title-coming"
		>
			<CalendarClockIcon aria-hidden className="size-4" />
			{m.marquee_coming_soon_on({ date: formatTmdbDate(date) })}
		</p>
	);
}

function ShareButton({ title }: { title: string }) {
	const share = async () => {
		const url = window.location.href.split("?")[0] ?? window.location.href;
		try {
			if (typeof navigator.share === "function") {
				await navigator.share({ title, url });
				return;
			}
			await navigator.clipboard.writeText(url);
			toast.success(m.marquee_share_copied());
		} catch (error) {
			// The viewer closed the share sheet: nothing to say.
			if (error instanceof DOMException && error.name === "AbortError") return;
			toast.error(m.marquee_share_failed());
		}
	};
	return (
		<Button variant="ghost" size="lg" onClick={share} data-testid="title-share">
			<Share2Icon aria-hidden />
			{m.marquee_action_share()}
		</Button>
	);
}

/**
 * The title's screen and lower mask: the backdrop between the masks with
 * the tagline as a subtitle, then the poster, the logo or title, the facts and the
 * actions. Play goes to the watch page, as the profile's progress says: *Resume*,
 * *Next* or *Rewatch* (Task 64); a movie's bar sits under the picture. A title not out yet
 * with a date says *Coming soon* and that date there instead (0504).
 */
export function TitleHero({
	title,
	imageBase,
	released,
	playable,
	progress,
	shape,
	videos,
}: {
	title: TitleFacts;
	imageBase: string;
	/** Out on the server's day: false shows *Coming soon* where Play would be. */
	released: boolean;
	playable: boolean;
	progress: TitleProgressData;
	/** A series' seasons and last aired episode: what *Mark series watched* marks at once. */
	shape?: SeriesShape | undefined;
	videos: ReadonlyArray<TitleVideo>;
}) {
	const ref = { media: title.media, id: title.id, slug: title.slug };
	// Caught up is watched too: the mark takes it back.
	const watchedAll = progress.cta?.kind === "rewatch" || progress.cta?.kind === "caughtUp";
	const length = lengthOf(title);
	const trailer = trailerOf(videos);
	const genres = title.genres.flatMap((genre) => (GENRE_LABELS[genre] ? [GENRE_LABELS[genre]()] : []));
	const logo = title.logo ? `${imageBase.replace(/\/$/, "")}/w500${title.logo}` : null;
	const status = title.media === "tv" && title.status ? statusLabel(title.status) : null;
	const backdrop = tmdbImage(imageBase, title.backdrop, "backdrop");
	preloadHero(backdrop);
	return (
		<section aria-labelledby="title-heading" data-testid="title-hero">
			<div className="bg-pd-mask">
				<div className={SCREEN}>
					<TmdbImage image={backdrop} alt="" label={title.title} aspect="backdrop" sizes="100vw" priority />
					{title.tagline ? (
						<p
							aria-hidden
							className="pd-scrim absolute inset-x-0 bottom-0 flex h-28 items-end justify-center px-6 pb-4 text-center"
						>
							<span className="line-clamp-2 max-w-3xl text-pd-sub text-pd-subtitle">{title.tagline}</span>
						</p>
					) : null}
					{progress.share !== null && progress.share > 0 ? (
						<div className="absolute inset-x-0 bottom-0">
							<ProgressBar value={progress.share} />
						</div>
					) : null}
				</div>
			</div>
			<div className="bg-pd-mask px-4 pt-4 pb-6 sm:px-6 lg:px-8">
				<div className="flex gap-5 md:items-end md:gap-6">
					<div className="hidden w-24 shrink-0 md:block lg:w-28">
						<TmdbImage
							image={tmdbImage(imageBase, title.poster, "poster")}
							alt=""
							label={title.title}
							aspect="poster"
							sizes="(min-width: 1024px) 7rem, 6rem"
						/>
					</div>
					<div className="flex min-w-0 flex-1 flex-col gap-3 xl:flex-row xl:items-end xl:justify-between xl:gap-8">
						<div className="flex min-w-0 flex-col gap-2">
							<h1
								id="title-heading"
								className="pd-display text-balance text-pd-title leading-none [&:lang(ne)]:leading-[1.2]"
								data-testid="title-heading"
							>
								{/* A logo is drawn for a dark ground: shown in the dark theme only, the name read either way. */}
								{logo ? (
									<img
										src={logo}
										alt=""
										aria-hidden
										className="hidden h-16 w-auto max-w-full object-contain object-left dark:block lg:h-20"
									/>
								) : null}
								<span className={logo ? "line-clamp-2 dark:sr-only" : "line-clamp-2"}>{title.title}</span>
							</h1>
							{title.tagline ? <p className="sr-only">{title.tagline}</p> : null}
							<p
								className="flex flex-wrap items-center gap-x-3 gap-y-1 text-pd-muted text-sm"
								data-testid="title-facts"
							>
								{title.year ? <span>{formatYear(title.year)}</span> : null}
								<CertBadge certification={title.certification} />
								{length ? <span>{length}</span> : null}
								{title.rating > 0 ? (
									<span className="inline-flex items-center gap-1">
										<RatingBadge rating={title.rating} className="text-pd-ink" />
										<span>({m.marquee_votes({ count: formatNumber(title.votes) })})</span>
									</span>
								) : null}
								{genres.length ? <span>{genres.join(" · ")}</span> : null}
							</p>
							{status || title.next ? (
								<p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-pd-muted text-sm">
									{status ? <span>{status}</span> : null}
									{title.next ? (
										<span data-testid="title-next-episode">
											{m.marquee_next_episode({
												code: episodeCode(title.next.season, title.next.episode),
												date: title.next.airDate ? formatTmdbDate(title.next.airDate) : m.marquee_date_unknown(),
											})}
										</span>
									) : null}
								</p>
							) : null}
						</div>
						<div className="flex flex-wrap items-center gap-2 xl:max-w-[55%] xl:justify-end">
							{playable ? (
								<PlayAction title={ref} progress={progress} />
							) : !released && title.releaseDate ? (
								<ComingSoon date={title.releaseDate} />
							) : null}
							{trailer ? (
								<VideoDialog video={trailer} title={title.title}>
									<Button variant={playable ? "outline" : "default"} size="lg" data-testid="title-trailer">
										<TvIcon aria-hidden />
										{m.marquee_action_trailer()}
									</Button>
								</VideoDialog>
							) : null}
							<MarkButton
								title={ref}
								target={{ scope: "title" }}
								watched={watchedAll}
								shape={shape}
								size="lg"
								label={
									watchedAll
										? m.marquee_mark_unwatched()
										: title.media === "movie"
											? m.marquee_mark_watched()
											: m.marquee_mark_series_watched()
								}
							/>
							<ListButton title={{ media: title.media, id: title.id, title: title.title }} />
							<HeartButton title={{ media: title.media, id: title.id, title: title.title }} />
							<RateButtons title={{ media: title.media, id: title.id, title: title.title }} />
							<ShareButton title={title.title} />
						</div>
					</div>
				</div>
			</div>
		</section>
	);
}
