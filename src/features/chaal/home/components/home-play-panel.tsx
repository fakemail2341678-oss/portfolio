import { Link, type LinkOptions } from "@tanstack/react-router";
import { CpuIcon, type LucideIcon, UsersIcon } from "lucide-react";
import { useChaalConnection } from "@/features/chaal/shell/hooks/use-chaal-connection";
import { useChaalStatus } from "@/features/chaal/shell/hooks/use-chaal-status";
import { m } from "@/paraglide/messages";
import { ConnectButton } from "../../connect/components/connect-button";
import { canConnect, connectionState, useConnectLichess } from "../../connect/hooks/use-connect";
import { chaalLinks } from "../../links";
import { QuickPair } from "../../play/components/quick-pair-panel";
import { canPlay } from "../../play/lib/online";
import { chaalPlayMutations } from "../../play/queries";

const focusRing = "outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

/** A way to play offline: a ruled row with its icon, name and line, opening the hub's setup. */
function OfflineWay({
	link,
	icon: Icon,
	title,
	body,
	testId,
}: {
	link: LinkOptions;
	icon: LucideIcon;
	title: string;
	body: string;
	testId: string;
}) {
	return (
		<li className="flex">
			<Link
				{...link}
				className={`ch-press flex flex-1 items-center gap-4 bg-ch-ground px-4 py-4 hover:bg-ch-plate ${focusRing}`}
				data-testid={testId}
			>
				<Icon aria-hidden className="size-6 shrink-0" strokeWidth={1.5} />
				<span className="flex min-w-0 flex-col gap-0.5">
					<span className="font-semibold">{title}</span>
					<span className="text-ch-muted text-sm">{body}</span>
				</span>
			</Link>
		</li>
	);
}

/**
 * The home's Play (Task 119, decision 0337; the comp's home): the paces quick pairing seeks on,
 * one tap each, when Lichess is connected; else one line to connect. Under them the two ways
 * to play here, against the computer and over the board, each opening its setup on the hub.
 */
export function HomePlay() {
	const status = useChaalStatus();
	const connection = useChaalConnection();
	const { connect, pending } = useConnectLichess();
	const online = status?.features.play !== false;
	const local = status?.features.local !== false;
	const state = connectionState(connection);
	const offline = { ...chaalLinks.play(), hash: "offline" } satisfies LinkOptions;
	return (
		<section aria-labelledby="chaal-home-play" className="flex flex-col gap-4" data-testid="chaal-home-play">
			<h2 id="chaal-home-play" className="ch-display ch-rule pt-4 text-ch-head">
				{m.chaal_play_title()}
			</h2>
			{online && canPlay(connection) ? (
				<QuickPair
					calls={chaalPlayMutations}
					rated={status?.play.rated !== false}
					mode={status?.play.quickPair ?? "all"}
					compact
				/>
			) : null}
			{local ? (
				<ul className="grid gap-px border border-ch-ink bg-ch-ink sm:grid-cols-2">
					<OfflineWay
						link={offline}
						icon={CpuIcon}
						title={m.chaal_home_computer()}
						body={m.chaal_home_computer_body()}
						testId="chaal-home-computer"
					/>
					<OfflineWay
						link={offline}
						icon={UsersIcon}
						title={m.chaal_home_over_board()}
						body={m.chaal_home_over_board_body()}
						testId="chaal-home-over-board"
					/>
				</ul>
			) : null}
			{online && !canPlay(connection) && canConnect(status) ? (
				<div className="flex flex-wrap items-start gap-x-3 gap-y-2 text-ch-muted">
					<p>{m.chaal_home_online_needs()}</p>
					<ConnectButton
						variant="link"
						className="h-auto p-0 text-ch-ink underline"
						onClick={() => void connect()}
						disabled={pending}
						data-testid="chaal-home-connect"
					>
						{state === "attention" ? m.chaal_reconnect() : m.chaal_connect()}
					</ConnectButton>
				</div>
			) : online && canPlay(connection) ? (
				<p className="text-ch-muted text-sm">
					<Link {...chaalLinks.play()} className="text-ch-ink underline underline-offset-4">
						{m.chaal_quick_more()}
					</Link>
				</p>
			) : null}
		</section>
	);
}
