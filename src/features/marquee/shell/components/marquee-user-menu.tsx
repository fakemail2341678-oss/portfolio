import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "@tanstack/react-router";
import { BookmarkIcon, CalendarDaysIcon, UsersIcon } from "lucide-react";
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
import { marqueeViewerQueryOptions } from "../../library/queries";
import { MARQUEE_PATHS, marqueeLinks } from "../../links";
import { ProfileAvatar } from "../../profiles/components/profile-avatar";
import { AUTH_PAGES, useReturnTo } from "../hooks/use-return-to";

/**
 * The top mask's account control: "Sign in" for visitors (they browse and watch
 * without one); for a session, a menu with the account (a guest is offered
 * Marquee's sign-up instead), the admin area when they may enter it, and sign out,
 * which stays in Marquee. With a profile (decision 0240) the button shows its picture, and
 * the menu leads to My List and to switching or managing profiles.
 */
export function MarqueeUserMenu() {
	const session = useSession();
	const { data: viewer } = useQuery({ ...marqueeViewerQueryOptions(), enabled: Boolean(session) });
	const signOut = useSignOut({ signedOutTo: MARQUEE_PATHS.home });
	const pathname = useLocation({ select: (location) => location.pathname });
	const back = useReturnTo();
	if (!session) {
		// Already on the way in: the page is the form.
		if (AUTH_PAGES.has(pathname)) return null;
		return (
			<Button asChild variant="ghost" size="sm">
				<Link {...marqueeLinks.signIn(back)} data-testid="marquee-sign-in-link">
					{m.marquee_sign_in()}
				</Link>
			</Button>
		);
	}
	const guest = session.isAnonymous === true;
	const name = guest ? m.guest_label() : session.user.name;
	const email = guest ? "" : session.user.email;
	// A guest stays "Guest": its profile is named after nobody.
	const shown = (guest ? name : viewer?.profile.name) || name || email;
	return (
		<DropdownMenu modal={false}>
			<DropdownMenuTrigger asChild>
				<Button variant="ghost" size="icon" data-testid="user-menu">
					{viewer && !guest ? (
						<ProfileAvatar avatar={viewer.profile.avatar} name={viewer.profile.name} size="sm" />
					) : (
						<UserAvatar name={name} email={email} />
					)}
					<span className="sr-only">{m.user_menu_label({ name: shown })}</span>
				</Button>
			</DropdownMenuTrigger>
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
