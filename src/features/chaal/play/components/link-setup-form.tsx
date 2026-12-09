import { useNavigate } from "@tanstack/react-router";
import { CopyIcon, LinkIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useChaalStatus } from "@/features/chaal/shell/hooks/use-chaal-status";
import { m } from "@/paraglide/messages";
import { sideName } from "../../chess/lib/speech";
import { chaalLinks } from "../../links";
import { useLive } from "../../live/hooks/use-live";
import { Choice } from "../../local/components/choice-picker";
import { paceOfKey } from "../lib/controls";
import { colorOptions } from "../lib/online";
import type { PlayCalls } from "../queries";
import type { ChallengeColor } from "../schema";
import { PaceField, RatedField } from "./pace-field";
import { StartButton } from "./start-button";

/** An open challenge to send a friend as a link; the game opens when they join. */
export function LinkSetupForm({ calls }: { calls: PlayCalls }) {
	const navigate = useNavigate();
	const live = useLive();
	const [pace, setPace] = useState("600+5");
	const [color, setColor] = useState<ChallengeColor>("random");
	const [rated, setRated] = useState(false);
	const ratedAllowed = useChaalStatus()?.play.rated !== false;
	const [open, setOpen] = useState<{ id: string; link: string; color: "white" | "black" } | null>(null);
	// Both wait for Lichess.
	const creating = useCrudMutation(calls.open(), { invalidate: [] });
	const cancelling = useCrudMutation(calls.cancel(), { invalidate: [] });
	const busy = creating.isPending;

	// The friend joined: the game starts with the link's id.
	const started = open ? live.games.some((game) => game.id === open.id) : false;
	useEffect(() => {
		if (open && started) void navigate(chaalLinks.game(open.id));
	}, [open, started, navigate]);

	const create = () => {
		const chosen = paceOfKey(pace);
		if (!chosen) return;
		creating.mutate({ pace: chosen, color, rated: ratedAllowed && rated }, { onSuccess: setOpen });
	};
	const cancel = () => {
		if (open) cancelling.mutate(open.id, { onSuccess: () => setOpen(null) });
	};
	const copy = async () => {
		if (!open) return;
		try {
			await navigator.clipboard.writeText(open.link);
			toast.success(m.chaal_online_link_copied());
		} catch {
			toast.error(m.chaal_online_link_copy_failed());
		}
	};

	if (open) {
		return (
			<div className="flex flex-col gap-4" data-testid="chaal-online-link-ready">
				<p className="text-sm">{m.chaal_online_link_ready({ side: sideName(open.color) })}</p>
				<div className="flex min-w-0 items-center gap-2">
					<Input
						value={open.link}
						readOnly
						aria-label={m.chaal_online_link_label()}
						className="min-w-0"
						data-testid="chaal-online-link-value"
					/>
					<Button
						type="button"
						variant="outline"
						size="icon"
						onClick={() => void copy()}
						aria-label={m.chaal_online_link_copy()}
						title={m.chaal_online_link_copy()}
					>
						<CopyIcon aria-hidden />
					</Button>
				</div>
				<output className="block text-ch-muted text-sm">{m.chaal_online_link_waiting()}</output>
				<Button
					type="button"
					variant="outline"
					onClick={cancel}
					disabled={cancelling.isPending}
					className="self-start"
					data-testid="chaal-online-link-cancel"
				>
					{m.chaal_challenge_cancel()}
				</Button>
			</div>
		);
	}
	return (
		<div className="flex flex-col gap-5" data-testid="chaal-online-link">
			<p className="text-ch-muted text-sm">{m.chaal_online_link_body()}</p>
			<PaceField value={pace} onChange={setPace} name="chaal-online-link" />
			<Choice
				legend={m.chaal_play_side()}
				name="link-side"
				value={color}
				onChange={setColor}
				columns={3}
				options={colorOptions()}
				testId="chaal-online-link-side"
			/>
			<RatedField value={rated} onChange={setRated} name="chaal-online-link" />
			<StartButton
				onClick={create}
				busy={busy}
				label={m.chaal_online_link_start()}
				testId="chaal-online-link-start"
				icon={<LinkIcon aria-hidden />}
			/>
		</div>
	);
}
