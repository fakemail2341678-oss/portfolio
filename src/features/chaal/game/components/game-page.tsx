import { useQuery } from "@tanstack/react-query";
import { getRouteApi, Link } from "@tanstack/react-router";
import { ExternalLinkIcon } from "lucide-react";
import { type ReactNode, useState } from "react";
import { errorMessage } from "@/components/errors/error-page";
import { MAIN_CONTENT } from "@/components/layout/skip-link";
import { Button } from "@/components/ui/button";
import { useChaalConnection } from "@/features/chaal/shell/hooks/use-chaal-connection";
import { useChaalStatus } from "@/features/chaal/shell/hooks/use-chaal-status";
import { useSession } from "@/hooks/use-session";
import { m } from "@/paraglide/messages";
import { ConnectButton } from "../../connect/components/connect-button";
import { canConnect, useConnectLichess } from "../../connect/hooks/use-connect";
import { chaalLinks } from "../../links";
import { liveGameQueryOptions } from "../../play/queries";
import { replayQueryOptions } from "../../players/queries";
import { BoardPlace, SAID_PLATE } from "../../shell/components/play-layout";
import { useNotPlaying } from "../../shell/hooks/use-zen";
import { SpectateBoard } from "../../watch/components/spectate-board";
import { lichessGameUrl } from "../lib/lichess-links";
import { boardPlays, inProgress } from "../load";
import { LiveGameBoard } from "./live-game-page";
import { MistakesTrainer } from "./mistakes-page";
import { ReplayBoard } from "./replay-page";

const route = getRouteApi("/_chaal/app/chaal/game/$id");

/**
 * /app/chaal/game/$id (noindex; decisions 0271 and 0272): a game the player plays on Lichess
 * while it's going on (Task 77), anyone else's followed live while it's played (Task 82), else
 * the game's replay for anyone (Task 81), or with `?practice=` its mistakes on the trainer (Task 54);
 * when a followed game ends, the replay takes over.
 * Every other case is said where the board would be: the feature off, a game being played
 * with Watch off (connect, or follow it on Lichess), a variant, a game Lichess doesn't have,
 * or Lichess unreachable.
 */
export function ChaalGamePage() {
	const { id } = route.useParams();
	const { practice } = route.useSearch();
	const session = useSession();
	const status = useChaalStatus();
	const connection = useChaalConnection();
	const connected = Boolean(connection && !connection.revoked && !connection.needsScopesFor.includes("play"));
	const playable = Boolean(session) && connected && status?.features.play !== false;
	const live = useQuery({ ...liveGameQueryOptions(id), enabled: playable });
	const liveGame =
		live.data && inProgress(live.data.game.state.status) && boardPlays(live.data.game.variant) ? live.data : null;
	// A followed game that ended (this one: the page stays when only its id changes): its replay is
	// asked for until Lichess's export has the ending.
	const [endedId, setEndedId] = useState<string | null>(null);
	const ended = endedId === id;
	const replay = useQuery({
		...replayQueryOptions(id),
		enabled: !liveGame && !(playable && live.isPending),
		refetchInterval: (query) => (ended && query.state.data?.ongoing ? 4_000 : false),
	});

	// Anything but the player's own game going on (a replay, a game watched, a message) isn't played here.
	useNotPlaying(!liveGame);
	if (liveGame) return <LiveGameBoard key={id} initial={liveGame} />;

	let body: ReactNode;
	if (status?.features.players === false && !playable)
		body = <Said testId="chaal-game-off" title={m.chaal_players_off_title()} text={m.chaal_players_off_body()} />;
	else if (replay.data) {
		const game = replay.data;
		if (game.ongoing && game.standard && status?.features.watch !== false)
			return <SpectateBoard key={id} game={game} onOver={() => setEndedId(id)} />;
		// A variant is said first, even the player's own: Chaal's board plays standard chess only.
		if (!game.standard)
			body = (
				<Said testId="chaal-game-variant" title={m.chaal_replay_variant_title()} text={m.chaal_replay_variant_body()}>
					<LichessLink id={id} />
				</Said>
			);
		else if (game.ongoing) body = <BeingPlayed id={id} canPlay={playable} />;
		else if (practice) return <MistakesTrainer key={`${id}:${practice}`} game={game} side={practice} />;
		else return <ReplayBoard key={id} game={game} />;
	} else if (replay.data === null)
		body = (
			<Said testId="chaal-game-missing" title={m.chaal_replay_missing_title()} text={m.chaal_replay_missing_body()}>
				<LichessLink id={id} />
			</Said>
		);
	else if (replay.isError)
		body = (
			<Said testId="chaal-game-error" title={m.chaal_game_error_title()} text={errorMessage(replay.error)}>
				<Button type="button" onClick={() => void replay.refetch()}>
					{m.error_retry()}
				</Button>
			</Said>
		);
	else body = <BoardPlace busy />;

	return (
		<main {...MAIN_CONTENT} className="flex flex-1 flex-col outline-none" data-testid="chaal-game">
			<h1 className="sr-only">{m.chaal_game_title()}</h1>
			{body}
		</main>
	);
}

/** Something said in the board's place: a title, a line, and what to do. */
function Said({
	title,
	text,
	children,
	testId,
}: {
	title: string;
	text: string;
	children?: ReactNode;
	testId: string;
}) {
	return (
		<BoardPlace>
			<div className={SAID_PLATE} data-testid={testId}>
				<p className="ch-display text-ch-head">{title}</p>
				<p className="max-w-prose text-ch-muted">{text}</p>
				<div className="flex flex-wrap gap-2">
					{children}
					<Button asChild variant="outline">
						<Link {...chaalLinks.play()}>{m.chaal_local_to_play()}</Link>
					</Button>
				</div>
			</div>
		</BoardPlace>
	);
}

function LichessLink({ id }: { id: string }) {
	return (
		<Button asChild variant="outline">
			<a href={lichessGameUrl(id)} rel="noopener" target="_blank">
				<ExternalLinkIcon aria-hidden />
				{m.chaal_game_on_lichess()}
			</a>
		</Button>
	);
}

/**
 * A game still being played that isn't shown live here: someone else's (follow it on
 * Lichess), or perhaps the player's own when they aren't connected for play (connect).
 */
function BeingPlayed({ id, canPlay }: { id: string; canPlay: boolean }) {
	const status = useChaalStatus();
	const { connect, pending } = useConnectLichess();
	return (
		<Said testId="chaal-game-playing" title={m.chaal_replay_playing_title()} text={m.chaal_replay_playing_body()}>
			{!canPlay && canConnect(status) ? (
				<ConnectButton onClick={() => void connect()} disabled={pending}>
					{m.chaal_replay_playing_connect()}
				</ConnectButton>
			) : null}
			<LichessLink id={id} />
		</Said>
	);
}
