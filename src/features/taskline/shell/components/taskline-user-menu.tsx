import { Link, useLocation } from "@tanstack/react-router";
import { ChevronsUpDownIcon, SlidersHorizontalIcon } from "lucide-react";
import { UserAvatar } from "@/components/data-display/user-avatar";
import {
	AccountMenuItem,
	AdminMenuItem,
	LanguageMenuItems,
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
import { TASKLINE_PATHS, tasklineLinks } from "../../links";

/**
 * The signed-in user's menu inside Taskline: their Taskline account page (a guest is
 * offered Taskline's sign-up instead), the other language, the admin area when they
 * may enter it, and sign out, which lands on Taskline's own landing.
 */
export function TasklineUserMenu({ variant = "compact" }: { variant?: "compact" | "sidebar" }) {
	const session = useSession();
	const signOut = useSignOut({ signedOutTo: TASKLINE_PATHS.landing });
	const location = useLocation();
	if (!session) return null;
	const guest = session.isAnonymous === true;
	const name = guest ? m.guest_label() : session.user.name;
	const email = guest ? "" : session.user.email;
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
							<span className="truncate text-caption text-muted-foreground">{email || m.taskline_guest_sandbox()}</span>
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
						account={tasklineLinks.account()}
						signUp={tasklineLinks.signUp(location.href)}
						signIn={tasklineLinks.signIn(location.href)}
					/>
					<DropdownMenuItem asChild>
						<Link {...tasklineLinks.mySettings()} data-testid="nav-my-settings">
							<SlidersHorizontalIcon aria-hidden />
							{m.taskline_my_settings()}
						</Link>
					</DropdownMenuItem>
					<LanguageMenuItems />
					{canEnterAdmin(session.permissions) ? <AdminMenuItem /> : null}
				</DropdownMenuGroup>
				<DropdownMenuSeparator />
				<SignOutMenuItem onSignOut={signOut} />
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
