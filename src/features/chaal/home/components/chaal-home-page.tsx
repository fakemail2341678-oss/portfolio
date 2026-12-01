import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Link, type LinkOptions } from "@tanstack/react-router";
import { MAIN_CONTENT } from "@/components/layout/skip-link";
import { useChaalConnection } from "@/features/chaal/shell/hooks/use-chaal-connection";
import { useChaalStatus } from "@/features/chaal/shell/hooks/use-chaal-status";
import { m } from "@/paraglide/messages";
import { connectionState } from "../../connect/hooks/use-connect";
import { chaalLinks } from "../../links";
import { dailyPuzzleQueryOptions } from "../../puzzles/queries";
import type { ChaalConnection } from "../../schema";
import { TvGrid } from "../../watch/components/tv-page";
import { tvQueryOptions } from "../../watch/queries";
import { chaalHomeQueryOptions } from "../queries";
import { DailyPuzzle } from "./daily-puzzle-panel";
import { HomePlay } from "./home-play-panel";
import { Announcement, FeaturedSection, HOME_SECTION } from "./home-section";

const focusRing = "outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

/** A way into the rest of Chaal: a ruled row with a title and a line. */
function Entry({ link, title, body, testId }: { link: LinkOptions; title: string; body: string; testId: string }) {
	return (
		<li className="flex">
			<Link
				{...link}
				className={`group flex flex-1 flex-col gap-1 border-ch-hair border-b py-3 ${focusRing}`}
				data-testid={testId}
			>
				<span className="font-semibold group-hover:underline group-hover:underline-offset-4">{title}</span>
				<span className="text-ch-muted text-sm">{body}</span>
			</Link>
		</li>
	);
}

/** The ways into the rest of Chaal (the admin's "Start here"): ruled rows, four to a line on a laptop. */
function Start({ connection }: { connection: ChaalConnection | null | undefined }) {
	const state = connectionState(connection);
	return (
		<section aria-labelledby="chaal-start" className={HOME_SECTION}>
			<h2 id="chaal-start" className="ch-display ch-rule pt-4 text-ch-head">
				{m.chaal_home_start()}
			</h2>
			<ul className="mt-2 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-4">
				<Entry
					link={chaalLinks.analysis()}
					title={m.chaal_home_entry_analysis()}
					body={m.chaal_home_entry_analysis_body()}
					testId="chaal-entry-analysis"
				/>
				<Entry
					link={chaalLinks.settings("connection")}
					title={
						// A connection Lichess refused, or one that lacks a scope, isn't connected: as HomePlay says.
						state === "ok"
							? m.chaal_home_entry_connected()
							: state === "attention"
								? m.chaal_reconnect()
								: m.chaal_home_entry_connect()
					}
					body={
						connection && state === "ok"
							? m.chaal_home_entry_connected_body({ username: connection.username })
							: m.chaal_home_entry_connect_body()
					}
					testId="chaal-entry-connection"
				/>
				<Entry
					link={chaalLinks.settings("board")}
					title={m.chaal_home_entry_board()}
					body={m.chaal_home_entry_board_body()}
					testId="chaal-entry-board"
				/>
				<Entry
					link={chaalLinks.about()}
					title={m.chaal_home_entry_about()}
					body={m.chaal_home_entry_about_body()}
					testId="chaal-entry-about"
				/>
			</ul>
		</section>
	);
}

/**
 * Lichess TV under the first screen: the first four channels' games as the server read them, still (no
 * feed, the clocks stopped): a glance that opens the channel, where the game is live. The home opens no stream.
 */
function TvRow() {
	const status = useChaalStatus();
	const off = status?.features.watch === false;
	// useQuery: the loader read it; a failed read leaves the row out rather than failing the home, which useSuspenseQuery would.
	const tv = useQuery({ ...tvQueryOptions(), enabled: !off });
	// Games Lichess hasn't exported yet have no position: the home's still row has nothing to draw for them.
	const games = tv.data?.games.filter((game) => game.fen !== null).slice(0, 4) ?? [];
	if (off || games.length === 0) return null;
	return (
		<section aria-labelledby="chaal-home-tv" className={HOME_SECTION} data-testid="chaal-home-tv">
			<div className="ch-rule mb-4 flex flex-wrap items-baseline justify-between gap-x-4 pt-4">
				<h2 id="chaal-home-tv" className="ch-display text-ch-head">
					{m.chaal_home_tv()}
				</h2>
				<Link
					{...chaalLinks.watch()}
					className={`text-ch-muted text-sm underline-offset-4 hover:underline ${focusRing}`}
				>
					{m.chaal_home_tv_all()}
				</Link>
			</div>
			<TvGrid games={games} live={null} className="sm:grid-cols-2 lg:grid-cols-4" />
		</section>
	);
}

/**
 * /app/chaal (PLAN Tasks 73, 84 and 119; decision 0337): the comp's home. First, Play (the
 * paces to seek on, the computer and the board) beside the puzzle of the day; then Lichess TV;
 * then the sections in the admin's order (Task 84, decision 0274): the announcement, the ways
 * into the rest of Chaal, and the featured broadcasts, tournaments, studies and themes.
 */
export function ChaalHome() {
	const status = useChaalStatus();
	const connection = useChaalConnection();
	const { data: home } = useSuspenseQuery(chaalHomeQueryOptions());
	// useQuery: the loader read it; a failed read (puzzles off, Lichess away) leaves the plate out rather than failing the home.
	const daily = useQuery({ ...dailyPuzzleQueryOptions(), enabled: status?.features.puzzles !== false });
	const puzzle = status?.features.puzzles === false ? null : (daily.data ?? null);

	return (
		<main {...MAIN_CONTENT} className="flex flex-1 flex-col outline-none" data-testid="chaal-home">
			<div
				className={`grid w-full gap-x-16 gap-y-10 px-4 pt-8 pb-12 sm:px-6 lg:px-8 lg:pt-12 ${puzzle ? "lg:grid-cols-[minmax(0,1fr)_minmax(20rem,26rem)]" : ""}`}
			>
				<div className="flex min-w-0 flex-col gap-8">
					<header className="flex flex-col gap-3">
						<h1 className="ch-display text-balance text-ch-title">{m.chaal_home_heading()}</h1>
						<p className="max-w-prose text-ch-muted">{m.chaal_home_intro()}</p>
					</header>
					<HomePlay />
				</div>
				{puzzle ? <DailyPuzzle puzzle={puzzle} /> : null}
			</div>
			<TvRow />
			{home.sections.map((key) => {
				if (key === "start") return <Start key={key} connection={connection} />;
				if (key === "announcement")
					return home.announcement ? <Announcement key={key} text={home.announcement} /> : null;
				return <FeaturedSection key={key} section={key} items={home.featured[key]} />;
			})}
		</main>
	);
}
