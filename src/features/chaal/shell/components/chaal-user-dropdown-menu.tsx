import { Link, useLocation } from "@tanstack/react-router";
import { LinkIcon, LogInIcon, SettingsIcon, UnlinkIcon, UserIcon, UserPlusIcon } from "lucide-react";
import type { DeferredMenuProps } from "@/components/navigation/deferred-menu";
import {
	AdminMenuItem,
	LanguageMenuItems,
	SignOutMenuItem,
	ThemeMenuItems,
} from "@/components/navigation/user-menu-items";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useChaalConnection } from "@/features/chaal/shell/hooks/use-chaal-connection";
import { useChaalStatus } from "@/features/chaal/shell/hooks/use-chaal-status";
import { useSession } from "@/hooks/use-session";
import { useSignOut } from "@/hooks/use-sign-out";
import { canEnterAdmin } from "@/lib/session";
import { m } from "@/paraglide/messages";
import { canConnect, connectionState, useConnectLichess } from "../../connect/hooks/use-connect";
import { useDisconnectLichess } from "../../connect/hooks/use-disconnect";
import { CHAAL_PATHS, chaalLinks } from "../../links";
import { ConnectionDot, STATE_TEXT } from "./chaal-user-menu";

const AUTH_PAGES = new Set(["/app/chaal/sign-in", "/app/chaal/sign-up"]);

/** Chaal's user menu, loaded on first use (`ChaalUserMenu`, `DeferredMenu`). */
export function ChaalUserDropdownMenu({ trigger, defaultOpen }: DeferredMenuProps) {
	const session = useSession();
	const status = useChaalStatus();
	const connection = useChaalConnection();
	const signOut = useSignOut({ signedOutTo: CHAAL_PATHS.home });
	const { connect, pending: connecting } = useConnectLichess();
	const disconnect = useDisconnectLichess();
	const location = useLocation();
	const state = connectionState(connection);
	const guest = session?.isAnonymous === true;
	const member = Boolean(session) && !guest;
	const name = member ? session?.user.name || session?.user.email : null;

	return (
		<DropdownMenu modal={false} defaultOpen={defaultOpen}>
			<DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="min-w-64">
				<DropdownMenuLabel className="flex flex-col gap-1 font-normal">
					<span className="truncate font-medium">
						{member ? name : guest ? m.guest_label() : m.chaal_menu_visitor()}
					</span>
					<span
						className="flex items-center gap-2 text-caption text-muted-foreground"
						data-testid="chaal-connection-state"
					>
						<ConnectionDot state={state} />
						{connection ? m.chaal_menu_lichess_as({ username: connection.username }) : STATE_TEXT[state]()}
					</span>
				</DropdownMenuLabel>
				<DropdownMenuSeparator />
				<DropdownMenuGroup>
					{canConnect(status) && state !== "ok" ? (
						<DropdownMenuItem onSelect={() => void connect()} disabled={connecting} data-testid="chaal-connect">
							<LinkIcon aria-hidden />
							<span className="flex flex-col">
								<span>{state === "attention" ? m.chaal_reconnect() : m.chaal_connect()}</span>
								<span className="text-caption text-muted-foreground">{m.chaal_connect_where()}</span>
							</span>
						</DropdownMenuItem>
					) : null}
					{connection ? (
						<DropdownMenuItem onSelect={() => void disconnect.ask()} disabled={disconnect.pending}>
							<UnlinkIcon aria-hidden />
							{m.chaal_disconnect()}
						</DropdownMenuItem>
					) : null}
					<DropdownMenuItem asChild>
						<Link {...chaalLinks.settings()} data-testid="nav-settings">
							<SettingsIcon aria-hidden />
							{m.chaal_settings_title()}
						</Link>
					</DropdownMenuItem>
				</DropdownMenuGroup>
				<DropdownMenuSeparator />
				<ThemeMenuItems />
				<DropdownMenuSeparator />
				<DropdownMenuGroup>
					<LanguageMenuItems />
				</DropdownMenuGroup>
				<DropdownMenuSeparator />
				<DropdownMenuGroup>
					{member ? (
						<DropdownMenuItem asChild>
							<Link to="/account" data-testid="nav-account">
								<UserIcon aria-hidden />
								{m.nav_account()}
							</Link>
						</DropdownMenuItem>
					) : AUTH_PAGES.has(location.pathname) ? null : (
						<>
							<DropdownMenuItem asChild>
								<Link {...chaalLinks.signIn(location.href)} data-testid="chaal-sign-in-link">
									<LogInIcon aria-hidden />
									{m.chaal_sign_in()}
								</Link>
							</DropdownMenuItem>
							<DropdownMenuItem asChild>
								<Link {...chaalLinks.signUp(location.href)} data-testid="nav-upgrade">
									<UserPlusIcon aria-hidden />
									{m.guest_create_account()}
								</Link>
							</DropdownMenuItem>
						</>
					)}
					{session && canEnterAdmin(session.permissions) ? <AdminMenuItem /> : null}
				</DropdownMenuGroup>
				{session ? (
					<>
						<DropdownMenuSeparator />
						<SignOutMenuItem onSignOut={signOut} />
					</>
				) : null}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
