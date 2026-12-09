import { Link, useLocation } from "@tanstack/react-router";
import { SlidersHorizontalIcon } from "lucide-react";
import type { DeferredMenuProps } from "@/components/navigation/deferred-menu";
import {
	AccountMenuItem,
	AdminMenuItem,
	LanguageMenuItems,
	SignOutMenuItem,
	UserMenuLabel,
} from "@/components/navigation/user-menu-items";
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

/** Taskline's user menu, loaded on first use (`TasklineUserMenu`, `DeferredMenu`). */
export function TasklineUserDropdownMenu({
	variant,
	trigger,
	defaultOpen,
}: { variant: "compact" | "sidebar" } & DeferredMenuProps) {
	const session = useSession();
	const signOut = useSignOut({ signedOutTo: TASKLINE_PATHS.landing });
	const location = useLocation();
	if (!session) return null;
	const guest = session.isAnonymous === true;
	const name = guest ? m.guest_label() : session.user.name;
	const email = guest ? "" : session.user.email;
	return (
		<DropdownMenu modal={false} defaultOpen={defaultOpen}>
			<DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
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
