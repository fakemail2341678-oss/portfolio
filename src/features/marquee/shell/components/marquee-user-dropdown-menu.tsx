import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { BookmarkIcon, CalendarDaysIcon, UsersIcon } from "lucide-react";
import type { DeferredMenuProps } from "@/components/navigation/deferred-menu";
import {
	AccountMenuItem,
	AdminMenuItem,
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
import { marqueeViewerQueryOptions } from "../../library/queries";
import { MARQUEE_PATHS, marqueeLinks } from "../../links";
import { useReturnTo } from "../hooks/use-return-to";

/** Marquee's user menu, loaded on first use (`MarqueeUserMenu`, `DeferredMenu`). */
export function MarqueeUserDropdownMenu({ trigger, defaultOpen }: DeferredMenuProps) {
	const session = useSession();
	const { data: viewer } = useQuery({ ...marqueeViewerQueryOptions(), enabled: Boolean(session) });
	const signOut = useSignOut({ signedOutTo: MARQUEE_PATHS.home });
	const back = useReturnTo();
	if (!session) return null;
	const guest = session.isAnonymous === true;
	const name = guest ? m.guest_label() : session.user.name;
	const email = guest ? "" : session.user.email;
	// A guest stays "Guest": its profile is named after nobody.
	const shown = (guest ? name : viewer?.profile.name) || name || email;
	return (
		<DropdownMenu modal={false} defaultOpen={defaultOpen}>
			<DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="min-w-56 bg-pd-mask">
				<UserMenuLabel name={shown} detail={email} />
				<DropdownMenuSeparator />
				<DropdownMenuGroup>
					<DropdownMenuItem asChild>
						<Link {...marqueeLinks.library()} data-testid="nav-library">
							<BookmarkIcon aria-hidden />
							{m.marquee_my_list()}
						</Link>
					</DropdownMenuItem>
					<DropdownMenuItem asChild>
						<Link {...marqueeLinks.schedule()} data-testid="nav-schedule">
							<CalendarDaysIcon aria-hidden />
							{m.marquee_schedule_title()}
						</Link>
					</DropdownMenuItem>
					<DropdownMenuItem asChild>
						<Link {...marqueeLinks.profiles()} data-testid="nav-profiles">
							<UsersIcon aria-hidden />
							{viewer && viewer.profiles > 1 ? m.marquee_nav_switch_profile() : m.marquee_nav_profiles()}
						</Link>
					</DropdownMenuItem>
				</DropdownMenuGroup>
				<DropdownMenuSeparator />
				<DropdownMenuGroup>
					<AccountMenuItem
						guest={guest}
						account={marqueeLinks.account()}
						signUp={marqueeLinks.signUp(back)}
						signIn={marqueeLinks.signIn(back)}
					/>
					{canEnterAdmin(session.permissions) ? <AdminMenuItem /> : null}
				</DropdownMenuGroup>
				<DropdownMenuSeparator />
				<SignOutMenuItem onSignOut={signOut} />
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
