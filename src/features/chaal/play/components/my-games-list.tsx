import { Link } from "@tanstack/react-router";
import { m } from "@/paraglide/messages";
import { MiniBoard } from "../../board/components/mini-board";
import { chaalLinks } from "../../links";
import { useLive } from "../../live/hooks/use-live";
import { orderGames, secondsLeftOf } from "../../live/store";
import { useChaalPreferences } from "../../settings/hooks/use-preferences";
import { useNow } from "../hooks/use-now";
import { eventPlayerName } from "../labels";
import { gamePace, timeLeftText } from "../lib/online";
import { ChallengeList } from "./challenge-list";

/**
 * "My games": the player's games in progress on Lichess, their move first and
 * then the least time left, each with its position, whose move it is and the time left.
 * Correspondence turns come from the games' list the tab leader reads (decision 0267).
 */
export function MyGamesList() {
	const live = useLive();
	const { preferences } = useChaalPreferences();
	const fast = live.games.some((game) => game.isMyTurn && (game.secondsLeft ?? Number.POSITIVE_INFINITY) < 3_600);
	const now = useNow(fast);
	const games = orderGames(live, now);
	return (
		<ChallengeList title={m.chaal_online_games()} empty={m.chaal_online_games_empty()} testId="chaal-online-games">
			{games.map((game) => {
				const left = secondsLeftOf(game, live.readAt[game.id], now);
				const name = eventPlayerName(game.opponent);
				return (
					<li key={game.id} className="ch-hairline py-2" data-testid="chaal-online-game" data-my-turn={game.isMyTurn}>
						<Link {...chaalLinks.game(game.id)} className="flex items-center gap-3 underline-offset-4 hover:underline">
							<MiniBoard
								fen={game.fen}
								orientation={game.color}
								coordinates={false}
								theme={preferences.board}
								pieces={preferences.pieces}
								className="w-14 shrink-0"
							/>
							<span className="flex min-w-0 flex-1 flex-col">
								<span className="truncate font-semibold">{name}</span>
								<span className="text-ch-muted text-xs">{gamePace(game)}</span>
							</span>
							<span className="flex shrink-0 flex-col items-end text-xs">
								{game.isMyTurn ? (
									<span className="font-semibold">{m.chaal_local_your_move()}</span>
								) : (
									<span className="text-ch-muted">{m.chaal_online_their_move()}</span>
								)}
								{left !== null ? (
									<span className="ch-figures text-ch-muted" data-testid="chaal-online-game-left">
										{m.chaal_games_left({ time: timeLeftText(left) })}
									</span>
								) : null}
							</span>
						</Link>
					</li>
				);
			})}
		</ChallengeList>
	);
}
