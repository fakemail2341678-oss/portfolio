import { useNavigate } from "@tanstack/react-router";
import { BotIcon } from "lucide-react";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { useChaalStatus } from "@/features/chaal/shell/hooks/use-chaal-status";
import { m } from "@/paraglide/messages";
import { chaalLinks } from "../../links";
import { Choice, ChoicesDisclosure } from "../../local/components/choice-picker";
import { useRememberedChoices } from "../../local/hooks/use-remembered-choices";
import { sideChoiceText } from "../labels";
import { AI_LEVELS, paceOfKey } from "../lib/controls";
import { colorOptions, paceText } from "../lib/online";
import type { PlayCalls } from "../queries";
import { aiChoicesSchema } from "../schema";
import { PaceField } from "./pace-field";
import { StartButton } from "./start-button";

/** The Lichess AI (Task 119a): the last choices in one line with Start beside it, Change opens them. */
export function AiSetupForm({ calls }: { calls: PlayCalls }) {
	const navigate = useNavigate();
	const status = useChaalStatus();
	const max = status?.play.aiMaxLevel ?? 8;
	const [choices, setChoices] = useRememberedChoices("ai", aiChoicesSchema, {
		level: String(Math.min(3, max)),
		pace: "600+5",
		color: "random",
	});
	// A remembered level above the admin's cap plays at the cap; a pace no longer offered, at the default.
	const level = String(Math.min(Number(choices.level), max));
	const pace = paceOfKey(choices.pace) ? choices.pace : "600+5";
	const { color } = choices;
	// Waits for Lichess, then opens the game; busy until it has.
	const challenge = useCrudMutation(calls.challengeAi(), { invalidate: [] });
	const busy = challenge.isPending || challenge.isSuccess;
	const start = () => {
		const chosen = paceOfKey(pace);
		if (!chosen) return;
		challenge.mutate(
			{ level: Number(level), pace: chosen, color },
			{ onSuccess: (game) => void navigate(chaalLinks.game(game.id)) },
		);
	};
	return (
		<div className="flex flex-col gap-3" data-testid="chaal-online-ai">
			<p className="text-ch-muted text-sm">{m.chaal_online_ai_body()}</p>
			<div className="flex items-start gap-4 border-ch-hair border-t pt-2">
				<ChoicesDisclosure
					summary={[m.chaal_play_summary_level({ level }), paceText(pace), sideChoiceText(color)].join(" · ")}
					testId="chaal-online-ai-choices"
				>
					<Choice
						legend={m.chaal_play_level()}
						name="ai-level"
						value={level}
						onChange={(next) => setChoices({ ...choices, level: next })}
						columns={4}
						options={AI_LEVELS.filter((value) => value <= max).map((value) => ({
							value: String(value),
							label: String(value),
						}))}
						testId="chaal-online-ai-level"
					/>
					<PaceField value={pace} onChange={(next) => setChoices({ ...choices, pace: next })} name="chaal-online-ai" />
					<Choice
						legend={m.chaal_play_side()}
						name="ai-side"
						value={color}
						onChange={(next) => setChoices({ ...choices, color: next })}
						columns={3}
						options={colorOptions()}
						testId="chaal-online-ai-side"
					/>
				</ChoicesDisclosure>
				<StartButton
					onClick={() => void start()}
					busy={busy}
					label={m.chaal_online_ai_start()}
					testId="chaal-online-ai-start"
					icon={<BotIcon aria-hidden />}
				/>
			</div>
		</div>
	);
}
