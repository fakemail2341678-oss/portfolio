import { Link, useLocation } from "@tanstack/react-router";
import { ChevronsUpDownIcon, PaletteIcon } from "lucide-react";
import { UserAvatar } from "@/components/data-display/user-avatar";
import {
	AccountMenuItem,
	AdminMenuItem,
	SignOutMenuItem,
	UserMenuLabel,
} from "@/components/navigation/user-menu-items";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSession } from "@/hooks/use-session";
import { useSignOut } from "@/hooks/use-sign-out";
import { canEnterAdmin } from "@/lib/session";
import { m } from "@/paraglide/messages";

/**
 * The signed-in user's menu: account, the admin area and appearance (when they may
 * enter it), sign out. `variant="sidebar"` shows the name and email next to the
 * avatar (the admin sidebar's footer); "compact" is the avatar alone (headers).
 * A guest (decision 0185) is "Guest", offered an account instead. Renders nothing
 * when signed out. Signing out lands on `signedOutTo`, the section's own page (decision 0396).
 */
export function UserMenu({
	variant = "compact",
	signedOutTo,
}: {
	variant?: "compact" | "sidebar";
	signedOutTo?: string;
}) {
	const session = useSession();
	const signOut = useSignOut({ signedOutTo });
	const here = useLocation({ select: (location) => location.href });
	if (!session) return null;
	const guest = session.isAnonymous === true;
	// A guest's placeholder address means nothing to them.
	const name = guest ? m.guest_label() : session.user.name;
	const email = guest ? "" : session.user.email;
	const admin = canEnterAdmin(session.permissions);
	return (
		<DropdownMenu modal={false}>
			<DropdownMenuTrigger asChild>
				{variant === "sidebar" ? (
					<Button
						variant="ghost"
						className="h-auto w-full justify-start gap-2 px-1.5 py-1.5 text-start group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:p-0.5"
						data-testid="user-menu"
					>
						<UserAvatar name={name} email={email} />
						<span className="flex min-w-0 flex-1 flex-col group-data-[collapsible=icon]:hidden">
							<span className="truncate font-medium text-body leading-5">{name || email}</span>
							<span className="truncate text-caption text-muted-foreground">{email}</span>
						</span>
						<ChevronsUpDownIcon className="text-muted-foreground group-data-[collapsible=icon]:hidden" aria-hidden />
					</Button>
				) : (
					<Button variant="ghost" size="icon" data-testid="user-menu">
						<UserAvatar name={name} email={email} />
						<span className="sr-only">{m.user_menu_label({ name: name || email })}</span>
					</Button>
				)}
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" side={variant === "sidebar" ? "top" : "bottom"} className="min-w-56">
				<UserMenuLabel name={name || email} detail={email} />
				<DropdownMenuSeparator />
				<DropdownMenuGroup>
					<AccountMenuItem
						guest={guest}
						account={{ to: "/account" }}
						signUp={{ to: "/upgrade" }}
						signIn={{ to: "/login", search: { redirect: here } }}
					/>
					{admin ? (
						<>
							<AdminMenuItem />
							<DropdownMenuItem asChild>
								<Link to="/admin/settings/appearance">
									<PaletteIcon aria-hidden />
									{m.admin_nav_appearance()}
								</Link>
							</DropdownMenuItem>
						</>
					) : null}
				</DropdownMenuGroup>
				<DropdownMenuSeparator />
				<SignOutMenuItem onSignOut={signOut} />
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
