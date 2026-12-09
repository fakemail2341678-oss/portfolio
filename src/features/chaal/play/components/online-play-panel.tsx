import { GlobeIcon } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { useChaalConnection } from "@/features/chaal/shell/hooks/use-chaal-connection";
import { useChaalStatus } from "@/features/chaal/shell/hooks/use-chaal-status";
import { m } from "@/paraglide/messages";
import { canConnect, useConnectLichess } from "../../connect/hooks/use-connect";
import { Choice } from "../../local/components/choice-picker";
import type { ChaalConnection } from "../../schema";
import type { PlaySearch } from "../../search";
import { canPlay } from "../lib/online";
import { chaalPlayMutations, type PlayCalls } from "../queries";
import { AiSetupForm } from "./ai-setup-form";
import { FriendSetupForm } from "./friend-setup-form";
import { LinkSetupForm } from "./link-setup-form";
import { LiveNowPanel } from "./live-now-panel";
import { QuickPair } from "./quick-pair-panel";

type Opponent = "ai" | "friend" | "link";

/**
 * The play hub's online part (decision 0266): play the Lichess AI, challenge
 * a player by name, or send a friend a link; and what's live now (games in progress, the
 * challenges to answer and those waiting). Quick pairing (Task 78) comes first, and the
 * games in progress are "My games", the player's move first with the time left. Every state
 * is said: online play off, not connected (connect), a connection to renew (reconnect).
 */
export function OnlinePlay({ calls = chaalPlayMutations, search = {} }: { calls?: PlayCalls; search?: PlaySearch }) {
	const status = useChaalStatus();
	const connection = useChaalConnection();
	let body: ReactNode;
	if (status?.features.play === false) {
		body = (
			<p className="text-ch-muted" data-testid="chaal-online-off">
				{m.chaal_online_off_body()}
			</p>
		);
	} else if (!canPlay(connection)) {
		body = <ConnectToPlay connection={connection ?? null} />;
	} else {
		body = (
			<div className="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-10">
				<div className="flex min-w-0 flex-col gap-8">
					{status?.play.quickPair === "off" ? null : (
						<QuickPair calls={calls} rated={status?.play.rated !== false} mode={status?.play.quickPair ?? "all"} />
					)}
					<OnlineSetup calls={calls} search={search} />
				</div>
				<LiveNowPanel me={connection.lichessId} calls={calls} />
			</div>
		);
	}
	return (
		<section className="flex flex-col gap-5" aria-labelledby="chaal-online-title" data-testid="chaal-online">
			<div className="flex flex-col gap-1">
				<h2 id="chaal-online-title" className="ch-display text-ch-head">
					{m.chaal_online_title()}
				</h2>
				<p className="max-w-prose text-pretty text-ch-muted text-sm">{m.chaal_online_lead()}</p>
			</div>
			{body}
		</section>
	);
}

/** Not connected, or connected without play's permissions: one action, connect or reconnect. */
function ConnectToPlay({ connection }: { connection: ChaalConnection | null }) {
	const status = useChaalStatus();
	const { connect, pending } = useConnectLichess();
	const reconnect = connection !== null;
	return (
		<div className="ch-rule flex flex-col items-start gap-3 pt-4" data-testid="chaal-online-connect">
			<p className="max-w-prose">
				{reconnect
					? connection.revoked
						? m.chaal_online_reconnect_revoked()
						: m.chaal_online_reconnect_scopes()
					: m.chaal_online_connect_body()}
			</p>
			{canConnect(status) || reconnect ? (
				<Button
					type="button"
					onClick={() => void connect()}
					disabled={pending}
					data-testid="chaal-online-connect-button"
				>
					<GlobeIcon aria-hidden />
					{reconnect ? m.chaal_reconnect() : m.chaal_connect()}
				</Button>
			) : (
				<p className="text-ch-muted text-sm">{m.chaal_online_connect_off()}</p>
			)}
		</div>
	);
}

/** Who to play online: the Lichess AI, a player by name, or a friend through a link. */
function OnlineSetup({ calls, search }: { calls: PlayCalls; search: PlaySearch }) {
	const [opponent, setOpponent] = useState<Opponent>(search.with ?? "ai");
	return (
		<div className="ch-rule flex flex-col gap-5 pt-4" data-testid="chaal-online-setup">
			<Choice
				legend={m.chaal_online_against()}
				name="opponent"
				value={opponent}
				onChange={setOpponent}
				columns={3}
				options={[
					{ value: "ai", label: m.chaal_online_ai() },
					{ value: "friend", label: m.chaal_online_friend() },
					{ value: "link", label: m.chaal_online_link() },
				]}
				testId="chaal-online-opponent"
			/>
			{opponent === "ai" ? (
				<AiSetupForm calls={calls} />
			) : opponent === "friend" ? (
				<FriendSetupForm calls={calls} search={search} />
			) : (
				<LinkSetupForm calls={calls} />
			)}
		</div>
	);
}
