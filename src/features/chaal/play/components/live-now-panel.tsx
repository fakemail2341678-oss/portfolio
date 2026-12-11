import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { m } from "@/paraglide/messages";
import { lichessGameUrl } from "../../game/lib/lichess-links";
import { boardPlays } from "../../game/load";
import { chaalKeys } from "../../keys";
import { chaalLinks } from "../../links";
import { useLive } from "../../live/hooks/use-live";
import { OriginalLink } from "../../shell/components/original-link";
import { challengePace } from "../labels";
import { reasonText } from "../lib/online";
import { challengesQueryOptions, type PlayCalls } from "../queries";
import { DECLINE_REASONS } from "../schema";
import { ChallengeList } from "./challenge-list";
import { MyGamesList } from "./my-games-list";

/** What's live now: games in progress, challenges to answer, challenges waiting. */
export function LiveNowPanel({ me, calls }: { me: string; calls: PlayCalls }) {
	const live = useLive();
	const navigate = useNavigate();
	const listed = useQuery({ ...challengesQueryOptions(), enabled: live.status !== "open" });
	const fromList = listed.data ? [...listed.data.incoming, ...listed.data.outgoing] : [];
	// The server's list until the stream has restated them: the store is empty until then.
	const challenges = (live.status === "open" && live.settled) || !listed.data ? live.challenges : fromList;
	const incoming = challenges.filter((challenge) => challenge.challenger?.id !== me && challenge.destUser !== null);
	const outgoing = challenges.filter((challenge) => challenge.challenger?.id === me && challenge.destUser !== null);
	// Each waits for Lichess; the list is read again after.
	const refresh = { invalidate: [chaalKeys.challenges()] };
	const accept = useCrudMutation(calls.accept(), refresh);
	const decline = useCrudMutation(calls.decline(), refresh);
	const cancel = useCrudMutation(calls.cancel(), refresh);
	const pending = [accept, decline, cancel].find((call) => call.isPending);
	const answering = pending
		? typeof pending.variables === "string"
			? pending.variables
			: pending.variables?.id
		: null;

	return (
		<div className="flex flex-col gap-5" data-testid="chaal-online-now">
			<MyGamesList />
			<ChallengeList
				title={m.chaal_challenges_incoming()}
				empty={m.chaal_challenges_incoming_empty()}
				testId="chaal-challenges-in"
			>
				{incoming.map((challenge) => (
					<li
						key={challenge.id}
						className="ch-hairline flex flex-wrap items-center justify-between gap-2 py-3"
						data-testid="chaal-challenge-in"
					>
						<div className="flex min-w-0 flex-col">
							<span className="truncate font-semibold">
								{challenge.challenger?.title ? `${challenge.challenger.title} ` : ""}
								{challenge.challenger?.name ?? "?"}
								{challenge.challenger?.rating ? (
									<span className="ch-figures ms-1.5 font-normal text-ch-muted text-xs">
										{challenge.challenger.rating}
									</span>
								) : null}
							</span>
							<span className="text-ch-muted text-xs">{challengePace(challenge)}</span>
						</div>
						<div className="flex gap-2">
							{boardPlays(challenge.variant) ? (
								<Button
									type="button"
									size="sm"
									disabled={answering === challenge.id}
									onClick={() =>
										accept.mutate(challenge.id, { onSuccess: () => void navigate(chaalLinks.game(challenge.id)) })
									}
									data-testid="chaal-challenge-accept"
								>
									{m.chaal_challenge_accept()}
								</Button>
							) : (
								// Chaal's board plays standard chess: a variant is answered on the chess server.
								<Button asChild size="sm" variant="outline">
									<OriginalLink href={lichessGameUrl(challenge.id)}>{m.chaal_challenge_open()}</OriginalLink>
								</Button>
							)}
							<DropdownMenu>
								<DropdownMenuTrigger asChild>
									<Button
										type="button"
										size="sm"
										variant="outline"
										disabled={answering === challenge.id}
										data-testid="chaal-challenge-decline"
									>
										{m.chaal_challenge_decline()}
									</Button>
								</DropdownMenuTrigger>
								<DropdownMenuContent align="end">
									<DropdownMenuLabel>{m.chaal_challenge_decline_why()}</DropdownMenuLabel>
									{DECLINE_REASONS.map((reason) => (
										<DropdownMenuItem
											key={reason}
											onSelect={() => decline.mutate({ id: challenge.id, reason })}
											data-testid={`chaal-decline-${reason}`}
										>
											{reasonText(reason)}
										</DropdownMenuItem>
									))}
								</DropdownMenuContent>
							</DropdownMenu>
						</div>
					</li>
				))}
			</ChallengeList>
			{outgoing.length > 0 ? (
				<ChallengeList title={m.chaal_challenges_outgoing()} empty="" testId="chaal-challenges-out">
					{outgoing.map((challenge) => (
						<li
							key={challenge.id}
							className="ch-hairline flex flex-wrap items-center justify-between gap-2 py-3"
							data-testid="chaal-challenge-out"
						>
							<div className="flex min-w-0 flex-col">
								<span className="truncate font-semibold">{challenge.destUser?.name ?? "?"}</span>
								<span className="text-ch-muted text-xs">{challengePace(challenge)}</span>
							</div>
							<Button
								type="button"
								size="sm"
								variant="outline"
								disabled={answering === challenge.id}
								onClick={() => cancel.mutate(challenge.id)}
								data-testid="chaal-challenge-cancel"
							>
								{m.chaal_challenge_cancel()}
							</Button>
						</li>
					))}
				</ChallengeList>
			) : null}
		</div>
	);
}
