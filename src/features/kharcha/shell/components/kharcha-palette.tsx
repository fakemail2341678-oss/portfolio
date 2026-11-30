import { useNavigate, useRouterState } from "@tanstack/react-router";
import {
	ChartPieIcon,
	HouseIcon,
	SearchIcon,
	SettingsIcon,
	UserIcon,
	UserPlusIcon,
	UsersIcon,
	WalletIcon,
} from "lucide-react";
import { useState } from "react";
import { CommandPalette, PreferenceCommands, ShortcutsCommand } from "@/components/navigation/command-palette";
import { CommandGroup, CommandItem, CommandSeparator } from "@/components/ui/command";
import { useSession } from "@/hooks/use-session";
import { useSignOut } from "@/hooks/use-sign-out";
import { m } from "@/paraglide/messages";
import { KHARCHA_PATHS, kharchaLinks } from "../../links";
import { CREATE_ACTIONS, type CreateAction } from "../hooks/use-kharcha-actions";
import { CREATE_ITEMS } from "./create-menu";

/**
 * Kharcha's palette (Ctrl/⌘ K, PLAN 14.5 "Keyboard"): its pages, the + menu's actions, the
 * shortcuts, theme, language and signing out. Each task adds its pages and actions (Spend's
 * searches in 93). What is typed can be searched for on Spend (Task 115a's walkthrough: an
 * expense was found nowhere from the palette).
 */
export function KharchaPalette({
	open,
	onOpenChange,
	onOpenShortcuts,
	onCreate,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onOpenShortcuts: () => void;
	onCreate: (action: CreateAction) => void;
}) {
	const navigate = useNavigate();
	const href = useRouterState({ select: (state) => state.location.href });
	const session = useSession();
	const signOut = useSignOut({ signedOutTo: KHARCHA_PATHS.landing });
	const guest = session?.isAnonymous === true;
	const [typed, setTyped] = useState("");
	const run = (action: () => void) => {
		onOpenChange(false);
		setTyped("");
		action();
	};
	const go = (navigation: () => Promise<void>) => run(() => void navigation());

	return (
		<CommandPalette
			open={open}
			onOpenChange={(next) => {
				if (!next) setTyped("");
				onOpenChange(next);
			}}
			placeholder={m.kharcha_palette_placeholder()}
			value={typed}
			onValueChange={setTyped}
		>
			{typed.trim() ? (
				<CommandGroup heading={m.kharcha_nav_search()}>
					<CommandItem
						// Keyed by what is typed: cmdk keeps the keywords an item mounted with (decision 0326).
						key={typed}
						value="search spend"
						keywords={[typed]}
						onSelect={() => go(() => navigate(kharchaLinks.spend(typed.trim())))}
						data-testid="kharcha-palette-search"
					>
						<SearchIcon aria-hidden />
						<span className="truncate">{m.kharcha_palette_search_spend({ q: typed.trim() })}</span>
					</CommandItem>
				</CommandGroup>
			) : null}
			<CommandGroup heading={m.command_group_actions()}>
				{CREATE_ACTIONS.map((action) => {
					const { icon: Icon, label } = CREATE_ITEMS[action];
					return (
						<CommandItem
							key={action}
							value={`create ${action}`}
							keywords={[label()]}
							onSelect={() => run(() => onCreate(action))}
						>
							<Icon aria-hidden />
							<span>{label()}</span>
						</CommandItem>
					);
				})}
				<ShortcutsCommand run={run} onOpenShortcuts={onOpenShortcuts} />
			</CommandGroup>
			<CommandGroup heading={m.command_group_pages()}>
				<CommandItem
					value="go home"
					keywords={[m.kharcha_nav_home()]}
					onSelect={() => go(() => navigate(kharchaLinks.home()))}
				>
					<HouseIcon aria-hidden />
					<span>{m.kharcha_nav_home()}</span>
				</CommandItem>
				<CommandItem
					value="go spend"
					keywords={[m.kharcha_nav_spend()]}
					onSelect={() => go(() => navigate(kharchaLinks.spend()))}
				>
					<WalletIcon aria-hidden />
					<span>{m.kharcha_nav_spend()}</span>
				</CommandItem>
				<CommandItem
					value="go insights"
					keywords={[m.kharcha_nav_insights(), m.kharcha_insights_budgets(), m.kharcha_insights_statement()]}
					onSelect={() => go(() => navigate(kharchaLinks.insights("overview")))}
				>
					<ChartPieIcon aria-hidden />
					<span>{m.kharcha_nav_insights()}</span>
				</CommandItem>
				<CommandItem
					value="go people"
					keywords={[m.kharcha_nav_people()]}
					onSelect={() => go(() => navigate(kharchaLinks.people()))}
				>
					<UsersIcon aria-hidden />
					<span>{m.kharcha_nav_people()}</span>
				</CommandItem>
				<CommandItem
					value="go settings"
					keywords={[m.kharcha_nav_settings()]}
					onSelect={() => go(() => navigate(kharchaLinks.settings("categories")))}
				>
					<SettingsIcon aria-hidden />
					<span>{m.kharcha_nav_settings()}</span>
				</CommandItem>
				{guest ? (
					<CommandItem
						value="sign up"
						keywords={[m.guest_create_account()]}
						onSelect={() => go(() => navigate(kharchaLinks.signUp(href)))}
					>
						<UserPlusIcon aria-hidden />
						<span>{m.guest_create_account()}</span>
					</CommandItem>
				) : (
					<CommandItem
						value="go account"
						keywords={[m.nav_account()]}
						onSelect={() => go(() => navigate(kharchaLinks.account()))}
					>
						<UserIcon aria-hidden />
						<span>{m.nav_account()}</span>
					</CommandItem>
				)}
			</CommandGroup>
			<CommandSeparator />
			<PreferenceCommands run={run} onSignOut={session ? signOut : undefined} />
		</CommandPalette>
	);
}
