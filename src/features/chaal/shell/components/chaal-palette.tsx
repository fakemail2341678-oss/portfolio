import { useNavigate, useRouterState } from "@tanstack/react-router";
import {
	BookOpenIcon,
	ChartSplineIcon,
	FlameIcon,
	HouseIcon,
	InfoIcon,
	LinkIcon,
	LogInIcon,
	MedalIcon,
	PuzzleIcon,
	RadioTowerIcon,
	SettingsIcon,
	SwordsIcon,
	TrophyIcon,
	TvIcon,
	UsersIcon,
} from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { CommandPalette, PreferenceCommands, ShortcutsCommand } from "@/components/navigation/command-palette";
import { CommandGroup, CommandItem, CommandSeparator } from "@/components/ui/command";
import { useChaalConnection } from "@/features/chaal/shell/hooks/use-chaal-connection";
import { useChaalStatus } from "@/features/chaal/shell/hooks/use-chaal-status";
import { useSession } from "@/hooks/use-session";
import { useSignOut } from "@/hooks/use-sign-out";
import { m } from "@/paraglide/messages";
import { canConnect, connectionState, useConnectLichess } from "../../connect/hooks/use-connect";
import { CHAAL_PATHS, chaalLinks } from "../../links";

const PalettePlayers = lazy(() => import("./players-palette"));

/**
 * Chaal's palette (Ctrl/⌘ K): its pages, connecting Lichess, the shortcuts,
 * theme, language, and signing in or out; players found by name (Task 81, loaded with the
 * first search), and each page's actions with their tasks.
 */
export function ChaalPalette({
	open,
	onOpenChange,
	onOpenShortcuts,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onOpenShortcuts: () => void;
}) {
	const navigate = useNavigate();
	const href = useRouterState({ select: (state) => state.location.href });
	const session = useSession();
	const status = useChaalStatus();
	const connection = useChaalConnection();
	const { connect } = useConnectLichess();
	const signOut = useSignOut({ signedOutTo: CHAAL_PATHS.home });
	const state = connectionState(connection);
	const [term, setTerm] = useState("");
	// Closed from outside (Ctrl K again): the next opening starts empty, as after a close here.
	const [wasOpen, setWasOpen] = useState(open);
	if (wasOpen !== open) {
		setWasOpen(open);
		if (!open) setTerm("");
	}
	const close = (next: boolean) => {
		if (!next) setTerm("");
		onOpenChange(next);
	};
	const run = (action: () => void) => {
		close(false);
		action();
	};
	const go = (navigation: () => Promise<void>) => run(() => void navigation());
	const member = session && !session.isAnonymous;

	return (
		<CommandPalette
			open={open}
			onOpenChange={close}
			placeholder={m.chaal_palette_placeholder()}
			value={term}
			onValueChange={setTerm}
		>
			{status?.features.players !== false && term.trim().length >= 3 ? (
				<Suspense fallback={null}>
					<PalettePlayers term={term} onPick={(username) => go(() => navigate(chaalLinks.player(username)))} />
				</Suspense>
			) : null}
			<CommandGroup heading={m.command_group_pages()}>
				<CommandItem
					value="go home"
					keywords={[m.chaal_nav_home()]}
					onSelect={() => go(() => navigate(chaalLinks.home()))}
				>
					<HouseIcon aria-hidden />
					<span>{m.chaal_nav_home()}</span>
				</CommandItem>
				<CommandItem
					value="go play"
					keywords={[m.chaal_nav_play(), m.chaal_local_vs_computer(), m.chaal_local_over_board()]}
					onSelect={() => go(() => navigate(chaalLinks.play()))}
				>
					<SwordsIcon aria-hidden />
					<span>{m.chaal_play_title()}</span>
				</CommandItem>
				<CommandItem
					value="go puzzles"
					keywords={[m.chaal_nav_puzzles(), m.chaal_puzzle_daily(), m.chaal_puzzle_streak()]}
					onSelect={() => go(() => navigate(chaalLinks.puzzles()))}
				>
					<PuzzleIcon aria-hidden />
					<span>{m.chaal_puzzles_title()}</span>
				</CommandItem>
				<CommandItem
					value="go puzzle streak"
					keywords={[m.chaal_puzzle_streak()]}
					onSelect={() => go(() => navigate(chaalLinks.puzzles({ mode: "streak" })))}
				>
					<FlameIcon aria-hidden />
					<span>{m.chaal_puzzle_streak()}</span>
				</CommandItem>
				<CommandItem
					value="go players"
					keywords={[m.chaal_players_title(), m.chaal_players_leaderboards()]}
					onSelect={() => go(() => navigate(chaalLinks.players()))}
				>
					<TrophyIcon aria-hidden />
					<span>{m.chaal_players_title()}</span>
				</CommandItem>
				<CommandItem
					value="go watch"
					keywords={[m.chaal_nav_watch(), m.chaal_watch_tv()]}
					onSelect={() => go(() => navigate(chaalLinks.watch()))}
				>
					<TvIcon aria-hidden />
					<span>{m.chaal_watch_title()}</span>
				</CommandItem>
				<CommandItem
					value="go broadcasts"
					keywords={[m.chaal_broadcasts_title()]}
					onSelect={() => go(() => navigate(chaalLinks.broadcasts()))}
				>
					<RadioTowerIcon aria-hidden />
					<span>{m.chaal_broadcasts_title()}</span>
				</CommandItem>
				<CommandItem
					value="go tournaments"
					keywords={[m.chaal_tournaments_title(), m.chaal_palette_arena()]}
					onSelect={() => go(() => navigate(chaalLinks.tournaments()))}
				>
					<MedalIcon aria-hidden />
					<span>{m.chaal_tournaments_title()}</span>
				</CommandItem>
				<CommandItem
					value="go teams"
					keywords={[m.chaal_teams_title()]}
					onSelect={() => go(() => navigate(chaalLinks.teams()))}
				>
					<UsersIcon aria-hidden />
					<span>{m.chaal_teams_title()}</span>
				</CommandItem>
				<CommandItem
					value="go studies"
					keywords={[m.chaal_studies_title()]}
					onSelect={() => go(() => navigate(chaalLinks.studies()))}
				>
					<BookOpenIcon aria-hidden />
					<span>{m.chaal_studies_title()}</span>
				</CommandItem>
				<CommandItem
					value="go analysis"
					keywords={[m.chaal_nav_analysis(), m.chaal_analysis_title()]}
					onSelect={() => go(() => navigate(chaalLinks.analysis()))}
				>
					<ChartSplineIcon aria-hidden />
					<span>{m.chaal_analysis_title()}</span>
				</CommandItem>
				<CommandItem
					value="go settings"
					keywords={[m.chaal_settings_title()]}
					onSelect={() => go(() => navigate(chaalLinks.settings()))}
				>
					<SettingsIcon aria-hidden />
					<span>{m.chaal_settings_title()}</span>
				</CommandItem>
				<CommandItem
					value="go about"
					keywords={[m.chaal_about_title()]}
					onSelect={() => go(() => navigate(chaalLinks.about()))}
				>
					<InfoIcon aria-hidden />
					<span>{m.chaal_about_title()}</span>
				</CommandItem>
			</CommandGroup>
			<CommandGroup heading={m.command_group_actions()}>
				{canConnect(status) && state !== "ok" ? (
					<CommandItem
						value="connect lichess"
						keywords={[m.chaal_connect(), "Lichess"]}
						onSelect={() => run(() => void connect())}
					>
						<LinkIcon aria-hidden />
						<span className="flex flex-col">
							<span>{state === "attention" ? m.chaal_reconnect() : m.chaal_connect()}</span>
							<span className="text-muted-foreground text-xs">{m.chaal_connect_where()}</span>
						</span>
					</CommandItem>
				) : null}
				<ShortcutsCommand run={run} onOpenShortcuts={onOpenShortcuts} />
			</CommandGroup>
			<CommandSeparator />
			<PreferenceCommands run={run} onSignOut={session ? signOut : undefined}>
				{member ? null : (
					<CommandItem
						value="sign-in"
						keywords={[m.chaal_sign_in()]}
						onSelect={() => go(() => navigate(chaalLinks.signIn(href)))}
					>
						<LogInIcon aria-hidden />
						<span>{m.chaal_sign_in()}</span>
					</CommandItem>
				)}
			</PreferenceCommands>
		</CommandPalette>
	);
}
