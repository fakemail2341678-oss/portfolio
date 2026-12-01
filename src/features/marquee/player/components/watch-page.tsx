import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeftIcon, ListVideoIcon, RectangleHorizontalIcon, TvIcon } from "lucide-react";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MAIN_CONTENT } from "@/components/layout/skip-link";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { localizedValue } from "@/lib/i18n/localized";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import { CatalogUnconfigured } from "../../home/components/catalog-unconfigured-panel";
import { TmdbImage } from "../../kit/components/tmdb-image";
import { tmdbImage } from "../../kit/lib/image";
import { HeartButton, ListIconButton } from "../../library/components/save-button";
import { marqueeWatchQueryOptions } from "../../library/queries";
import { marqueeLinks } from "../../links";
import { WatchTogetherButton } from "../../party/components/watch-together-button";
import { titleRouteParams } from "../../search";
import { episodeCode } from "../../title/components/title-hero";
import { VideoDialog } from "../../title/components/video-dialog";
import { usePictureInPicture } from "../hooks/use-picture-in-picture";
import { useWatchPlayer, type WatchPlayer } from "../hooks/use-watch-player";
import { ADAPTERS } from "../lib/adapters";
import { playOrder } from "../lib/machine";
import type { WatchPageData } from "../lib/watch-types";
import { FullscreenButton, PipButton, playerBox, SeekLine, ShieldControls } from "./player-chrome-overlay";
import { PlayerFrame } from "./player-frame";
import { BlockerHint, EpisodesSheet, ReportDialog, UpNext } from "./watch-panel";

/** The frame in a picture-in-picture window, which has none of the app's stylesheets. */
const FILL: CSSProperties = { display: "block", width: "100vw", height: "100vh", border: 0 };

const route = getRouteApi("/_marquee/app/marquee/watch/$type/$id");

type Data = Extract<WatchPageData, { configured: true }>;

/**
 * The servers as plain buttons (decision 0334): Auto, then the sources in the order the
 * player tries them, one press to switch. The server renders them in the `ok` order from
 * the page's data, so they're there before the player picks; the pressed one is the pick,
 * or Auto. Arrow keys move between them (a radio group).
 */
function ServerButtons({ player, data }: { player: WatchPlayer; data: Data }) {
	if (data.sources.length < 2) return null;
	const listed = player.order.length ? player.order : playOrder(data.sources, data.order, "ok");
	return (
		<ToggleGroup
			type="single"
			value={player.picked ?? "auto"}
			onValueChange={(value) => value && player.choose(value === "auto" ? null : value)}
			aria-label={m.marquee_server_label()}
			spacing={1}
			size="sm"
			className="flex-wrap"
			data-testid="watch-servers"
		>
			<ToggleGroupItem value="auto" className={SERVER_BUTTON} data-testid="server-auto">
				{m.marquee_server_auto()}
			</ToggleGroupItem>
			{listed.map((source) => (
				<ToggleGroupItem key={source.id} value={source.id} className={SERVER_BUTTON} data-testid="server-option">
					{source.quality
						? m.marquee_server_quality({ name: localizedValue(source.name), quality: source.quality })
						: localizedValue(source.name)}
				</ToggleGroupItem>
			))}
		</ToggleGroup>
	);
}

/** A server button: a piece of the ground, the pressed one in ink, as the comp draws them. */
const SERVER_BUTTON =
	"bg-pd-ground-2 text-pd-ink hover:bg-pd-ground hover:text-pd-ink data-[state=on]:bg-pd-ink data-[state=on]:text-pd-mask";

function Screen({ data }: { data: Data }) {
	const navigate = useNavigate();
	const frameRef = useRef<HTMLIFrameElement>(null);
	const wrapper = useRef<HTMLDivElement>(null);
	const player = useWatchPlayer(data, frameRef);
	const [theater, setTheater] = useState(false);
	const [episodesOpen, setEpisodesOpen] = useState(false);
	const [shielded, setShielded] = useState(true);
	const [upNextDismissed, setUpNextDismissed] = useState(false);
	const pip = usePictureInPicture();
	// A frame that moves between windows reloads, so it starts again from where the viewer is.
	const [moved, setMoved] = useState<{ base: string; url: string } | null>(null);
	const frameUrl = moved && moved.base === player.src ? moved.url : player.src;
	const resumeHere = () => {
		const url = player.resumeSrc();
		if (url && player.src) setMoved({ base: player.src, url });
	};
	// The window can close long after it opened, on another server: what it runs then is the latest.
	const resumeLatest = useRef(resumeHere);
	useEffect(() => {
		resumeLatest.current = resumeHere;
	});
	const togglePip = () => {
		resumeHere();
		if (pip.host) {
			pip.close();
			return;
		}
		const box = wrapper.current?.getBoundingClientRect();
		void pip.open({ width: box?.width ?? 640, height: box?.height ?? 360 }, () => resumeLatest.current());
	};
	const { title, episode } = data;
	const adapter = player.source ? ADAPTERS[player.source.adapter] : null;
	const canCommand = Boolean(adapter?.command) && player.ready;
	// Marquee's controls take a row when the first source obeys commands, rendered from the server so the bar never grows.
	const firstSource = data.sources.find((source) => source.id === data.order.ok[0]);
	const controlsRow = firstSource ? ADAPTERS[firstSource.adapter].command !== null : false;
	const watchLink = (target: { season: number; episode: number }) =>
		marqueeLinks.watch(title.media, title.id, title.slug, target);

	useShortcuts(m.shortcuts_group_player(), [
		{ keys: "N", name: m.marquee_watch_shortcut_next(), run: () => data.next && void navigate(watchLink(data.next)) },
		{
			keys: "P",
			name: m.marquee_watch_shortcut_previous(),
			run: () => data.previous && void navigate(watchLink(data.previous)),
		},
		{ keys: "E", name: m.marquee_watch_shortcut_episodes(), run: () => episode && setEpisodesOpen((open) => !open) },
		{ keys: "T", name: m.marquee_watch_theater(), run: () => setTheater((on) => !on) },
		{ keys: "Escape", name: m.marquee_watch_shortcut_leave_theater(), run: () => setTheater(false) },
		{
			keys: "K",
			name: m.marquee_watch_shortcut_play(),
			run: () => canCommand && player.command({ action: player.playing ? "pause" : "play" }),
		},
	]);

	const heading = episode ? `${title.title} · ${episodeCode(episode.season, episode.episode)}` : title.title;
	const frameTitle = player.source
		? m.marquee_player_frame({ title: heading, source: localizedValue(player.source.name) })
		: heading;

	return (
		<>
			<section aria-label={m.marquee_watch_player()} className="bg-pd-mask" data-testid="watch-player">
				<div ref={wrapper} className={playerBox(theater, "mask")} data-testid="watch-box" data-status={player.status}>
					{frameUrl && player.source && pip.host ? (
						<>
							{createPortal(
								<PlayerFrame
									url={frameUrl}
									origins={player.source.origins}
									adapter={ADAPTERS[player.source.adapter]}
									sandbox={player.source.sandbox}
									title={frameTitle}
									frameRef={frameRef}
									onEvent={player.onEvent}
									target={player.target}
									host={pip.host}
									className=""
									style={FILL}
								/>,
								pip.host.document.body,
							)}
							<output
								className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black p-6 text-center text-pd-on-picture"
								data-testid="watch-pip"
							>
								<p className="text-sm">{m.marquee_player_pip_active()}</p>
								<Button size="sm" variant="outline" onClick={togglePip}>
									{m.marquee_player_pip_back()}
								</Button>
							</output>
						</>
					) : frameUrl && player.source ? (
						<PlayerFrame
							url={frameUrl}
							origins={player.source.origins}
							adapter={ADAPTERS[player.source.adapter]}
							sandbox={player.source.sandbox}
							title={frameTitle}
							frameRef={frameRef}
							onEvent={player.onEvent}
							target={player.target}
							className="absolute inset-0 size-full"
						/>
					) : (
						<TmdbImage
							image={tmdbImage(data.imageBase, episode?.still ?? title.backdrop, "backdrop")}
							alt=""
							label={title.title}
							aspect="backdrop"
							sizes="100vw"
							priority
						/>
					)}
					{canCommand && shielded && !pip.host ? (
						// The shield: the iframe never gets a click, so clicks can't open ads (PLAN 12.5).
						<button
							type="button"
							className="absolute inset-0 size-full cursor-pointer outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset"
							onClick={() => player.command({ action: player.playing ? "pause" : "play" })}
							aria-label={player.playing ? m.marquee_player_pause() : m.marquee_player_play()}
							data-testid="click-shield"
						/>
					) : null}
					{player.clickHint && player.status === "loading" ? (
						<p className="pointer-events-none absolute inset-x-0 top-0 bg-pd-scrim/0 p-3 text-center text-pd-on-picture text-sm">
							<span className="bg-black/70 px-2 py-1">{m.marquee_player_press_play()}</span>
						</p>
					) : null}
					{player.status === "unavailable" || player.status === "off" ? (
						<output
							className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/75 p-6 text-center text-pd-on-picture"
							data-testid="watch-unavailable"
						>
							<p className="pd-display text-pd-head">
								{data.playback === "off" ? m.marquee_watch_off() : m.marquee_watch_unavailable()}
							</p>
							{data.playback === "off" ? null : <p className="text-sm">{m.marquee_watch_unavailable_detail()}</p>}
							<div className="flex flex-wrap justify-center gap-2">
								{data.trailer ? (
									<VideoDialog video={data.trailer} title={title.title}>
										<Button size="sm">
											<TvIcon aria-hidden />
											{m.marquee_action_trailer()}
										</Button>
									</VideoDialog>
								) : null}
								{data.playback === "off" ? null : <ReportDialog data={data} sourceId={null} variant="outline" />}
							</div>
						</output>
					) : null}
					{player.nearEnd && data.next && !upNextDismissed ? (
						<UpNext
							data={data}
							next={data.next}
							paused={!player.playing && !player.ended}
							onCancel={() => setUpNextDismissed(true)}
						/>
					) : null}
				</div>
				<div className="flex flex-col gap-2 px-4 pt-1 pb-4 sm:px-6 lg:px-8" data-testid="player-bar">
					<SeekLine
						position={player.position}
						duration={player.duration}
						enabled={canCommand}
						onSeek={(position) => player.command({ action: "seek", position })}
						className="w-full"
					/>
					<div className="flex flex-wrap items-center gap-1" data-testid="player-tools">
						{controlsRow ? (
							<ShieldControls
								player={player}
								enabled={canCommand}
								shielded={shielded}
								onShield={setShielded}
								wrapper={wrapper}
								seek={false}
							/>
						) : (
							<FullscreenButton wrapper={wrapper} disabled={!player.src || Boolean(pip.host)} />
						)}
						<PipButton
							supported={pip.supported}
							active={Boolean(pip.host)}
							disabled={!player.src}
							onToggle={togglePip}
							className="max-md:hidden"
						/>
						<div className="flex flex-wrap items-center gap-1 md:ms-auto">
							{episode ? (
								<Button
									variant="ghost"
									size="sm"
									onClick={() => setEpisodesOpen(true)}
									data-testid="watch-episodes-open"
								>
									<ListVideoIcon aria-hidden />
									{m.marquee_episodes_heading()}
								</Button>
							) : null}
							<Button
								variant="ghost"
								size="sm"
								aria-pressed={theater}
								onClick={() => setTheater((on) => !on)}
								className="max-md:hidden"
								data-testid="watch-theater"
							>
								<RectangleHorizontalIcon aria-hidden />
								{m.marquee_watch_theater()}
							</Button>
							<ListIconButton title={{ media: title.media, id: title.id, title: title.title }} playerMounted />
							<HeartButton title={{ media: title.media, id: title.id, title: title.title }} playerMounted />
							{data.party && data.playback === "on" ? (
								<WatchTogetherButton data={data} position={player.position} />
							) : null}
						</div>
					</div>
					<div className="flex flex-wrap items-center gap-x-3 gap-y-3 pt-1">
						<h1
							id="watch-heading"
							className="me-auto min-w-0 basis-full pe-4 md:basis-auto"
							data-testid="watch-heading"
						>
							<span className="pd-display line-clamp-2 text-pd-head">{title.title}</span>
							{episode ? (
								<span className="mt-1 block truncate text-pd-muted text-sm">
									{episodeCode(episode.season, episode.episode)}
									{episode.name ? ` · ${episode.name}` : null}
								</span>
							) : null}
						</h1>
						<ServerButtons player={player} data={data} />
						<BlockerHint />
						{data.playback === "on" ? (
							<ReportDialog data={data} sourceId={player.source?.id ?? null} variant="outline" />
						) : null}
					</div>
				</div>
			</section>
			{theater ? null : (
				<div className="flex flex-col gap-2 px-4 pt-6 pb-4 sm:px-6 lg:px-8">
					<Link
						{...marqueeLinks.title(title.media, title.id, title.slug)}
						className="inline-flex w-fit items-center gap-1 text-pd-muted text-sm hover:text-pd-ink"
						data-testid="watch-back"
					>
						<ArrowLeftIcon aria-hidden className="size-4" />
						{m.marquee_watch_back()}
					</Link>
					{title.overview ? (
						<p className="max-w-prose text-pd-muted text-sm leading-relaxed">{title.overview}</p>
					) : null}
					<p className="text-pd-muted text-xs">
						{controlsRow ? m.marquee_watch_shortcuts_play() : m.marquee_watch_shortcuts()}
					</p>
				</div>
			)}
			{episode ? <EpisodesSheet data={data} open={episodesOpen} onOpenChange={setEpisodesOpen} /> : null}
		</>
	);
}

/**
 * The watch page (PLAN Task 64, decisions 0236 and 0334), noindex: the player between the
 * masks; the lower mask with the progress line across it, the controls (Marquee's where the
 * player obeys commands, episodes, theater, the library's buttons), then the title at its
 * start and the servers, the ad-blocker button and *Report a problem* at its end; under
 * it, the way back, the overview and the keys.
 */
export function MarqueeWatchPage() {
	const params = titleRouteParams(route.useParams());
	const search = route.useSearch();
	const { data } = useSuspenseQuery(
		marqueeWatchQueryOptions(getLocale(), params?.type ?? "movie", params?.id ?? 0, search.s, search.e),
	);
	return (
		// Named: a player's own document may hold a <main> too, and landmarks must differ.
		<main
			{...MAIN_CONTENT}
			aria-label={m.marquee_watch_main()}
			className="flex flex-1 flex-col outline-none"
			data-testid="marquee-watch"
		>
			{data.configured ? (
				// A new episode is a new player: its state starts over.
				<Screen key={`${data.title.id}:${data.episode?.season}:${data.episode?.episode}`} data={data} />
			) : (
				<>
					<h1 className="sr-only">{m.marquee_catalog_unconfigured()}</h1>
					<CatalogUnconfigured />
				</>
			)}
		</main>
	);
}
