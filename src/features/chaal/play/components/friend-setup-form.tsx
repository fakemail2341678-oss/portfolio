import { useNavigate } from "@tanstack/react-router";
import { UserRoundIcon } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useChaalStatus } from "@/features/chaal/shell/hooks/use-chaal-status";
import { m } from "@/paraglide/messages";
import { chaalKeys } from "../../keys";
import { chaalLinks } from "../../links";
import { useLive } from "../../live/hooks/use-live";
import { Choice } from "../../local/components/choice-picker";
import type { PlaySearch } from "../../search";
import { useChallengeStream } from "../hooks/use-challenge-stream";
import { type OnlinePace, paceOfKey } from "../lib/controls";
import { colorOptions, initialPace, sentText } from "../lib/online";
import type { PlayCalls } from "../queries";
import { type ChallengeColor, lichessUsernameSchema } from "../schema";
import { PaceField, RatedField } from "./pace-field";
import { StartButton } from "./start-button";

/** A challenge to a player by name: a clock's waits on the page, a correspondence one is sent and listed. */
export function FriendSetupForm({ calls, search }: { calls: PlayCalls; search: PlaySearch }) {
	const navigate = useNavigate();
	const live = useLive();
	const nameId = useId();
	const [username, setUsername] = useState(search.opponent ?? "");
	const [pace, setPace] = useState(initialPace(search.pace, "600+5"));
	const [color, setColor] = useState<ChallengeColor>(search.color ?? "random");
	const [rated, setRated] = useState(search.rated ?? false);
	const ratedAllowed = useChaalStatus()?.play.rated !== false;
	const [invalid, setInvalid] = useState(false);
	// A correspondence challenge waits for Lichess; a clock's goes through the stream.
	const byDays = useCrudMutation(calls.challengePlayer(), { invalidate: [chaalKeys.challenges()] });
	const busy = byDays.isPending;
	const challenge = useChallengeStream({ onAccepted: (id) => void navigate(chaalLinks.game(id)) });
	const sent = challenge.sent;
	const waiting = sent?.state === "sending" || sent?.state === "waiting";

	const send = async () => {
		const name = lichessUsernameSchema.safeParse(username);
		const chosen: OnlinePace | null = paceOfKey(pace);
		setInvalid(!name.success);
		if (!name.success || !chosen) return;
		// With rated play off, a link's `rated` asks for nothing the page doesn't offer.
		const input = { username: name.data, pace: chosen, color, rated: ratedAllowed && rated };
		if (chosen.kind === "clock") {
			void challenge.send(input);
			return;
		}
		byDays.mutate(input, { onSuccess: () => toast.success(m.chaal_challenge_sent_days({ name: name.data })) });
	};

	return (
		<div className="flex flex-col gap-5" data-testid="chaal-online-friend">
			<p className="text-ch-muted text-sm">{m.chaal_online_friend_body()}</p>
			<div className="flex flex-col gap-1.5">
				<label htmlFor={nameId} className="font-medium text-sm">
					{m.chaal_online_username()}
				</label>
				<Input
					id={nameId}
					value={username}
					onChange={(event) => setUsername(event.target.value)}
					autoComplete="off"
					spellCheck={false}
					maxLength={30}
					aria-invalid={invalid || undefined}
					aria-describedby={invalid ? `${nameId}-error` : undefined}
					disabled={waiting}
					data-testid="chaal-online-username"
				/>
				{invalid ? (
					<p id={`${nameId}-error`} className="text-ch-danger text-sm">
						{m.chaal_online_username_invalid()}
					</p>
				) : null}
			</div>
			<PaceField value={pace} onChange={setPace} name="chaal-online-friend" />
			<Choice
				legend={m.chaal_play_side()}
				name="friend-side"
				value={color}
				onChange={setColor}
				columns={3}
				options={colorOptions()}
				testId="chaal-online-friend-side"
			/>
			<RatedField value={rated} onChange={setRated} name="chaal-online-friend" />
			{sent ? (
				<output className="ch-hairline block py-2 text-sm" data-testid="chaal-online-sent" data-state={sent.state}>
					{sentText(sent, sent.state === "declined" && sent.id ? (live.declined[sent.id] ?? null) : null)}
				</output>
			) : null}
			{waiting ? (
				<Button
					type="button"
					variant="outline"
					onClick={challenge.cancel}
					className="self-start"
					data-testid="chaal-online-friend-cancel"
				>
					{m.chaal_challenge_cancel()}
				</Button>
			) : (
				<StartButton
					onClick={() => void send()}
					busy={busy}
					label={m.chaal_online_friend_start()}
					testId="chaal-online-friend-start"
					icon={<UserRoundIcon aria-hidden />}
				/>
			)}
		</div>
	);
}
