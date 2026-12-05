import { Link, useLocation } from "@tanstack/react-router";
import { SettingsIcon } from "lucide-react";
import {
	AccountMenuItem,
	AdminMenuItem,
	LanguageMenuItems,
	SignOutMenuItem,
	ThemeMenuItems,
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
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import { PersonAvatar } from "../../kit/components/person-avatar";
import { KHARCHA_PATHS, kharchaLinks } from "../../links";
import type { KharchaPerson } from "../../types";

/**
 * The caller's menu: their account (a guest is offered sign-up, which keeps
 * their sample data), their settings (Task 89: categories, tags, methods, rules), the other language, the theme, the admin area when they may enter it,
 * and sign out, back to Kharcha's landing. The trigger is their plate: at the rail's foot on
 * a laptop, in the red top bar on a phone.
 */
export function KharchaUserMenu({ person, place }: { person: KharchaPerson | undefined; place: "rail" | "bar" }) {
	const session = useSession();
	const signOut = useSignOut({ signedOutTo: KHARCHA_PATHS.landing });
	const location = useLocation();
	if (!session) return null;
	const guest = session.isAnonymous === true;
	const name = guest ? m.guest_label() : person?.name || session.user.name || session.user.email;
	const email = guest ? "" : session.user.email;
	return (
		<DropdownMenu modal={false}>
			<DropdownMenuTrigger
				className={cn(
					"kh-ease grid size-11 place-items-center rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-kh-thread",
					place === "rail" ? "hover:bg-kh-cloth-deep" : "hover:bg-kh-cloth-deep/70",
				)}
				data-testid="user-menu"
			>
				<PersonAvatar name={name} color={person?.color ?? "gray"} />
				<span className="sr-only">{m.user_menu_label({ name })}</span>
			</DropdownMenuTrigger>
			<DropdownMenuContent
				align={place === "rail" ? "start" : "end"}
				side={place === "rail" ? "right" : "bottom"}
				className="min-w-60"
			>
				<UserMenuLabel name={name} detail={email} />
				<DropdownMenuSeparator />
				<DropdownMenuGroup>
					<AccountMenuItem
						guest={guest}
						account={kharchaLinks.account()}
						signUp={kharchaLinks.signUp(location.href)}
						signIn={kharchaLinks.signIn(location.href)}
					/>
					<DropdownMenuItem asChild>
						<Link {...kharchaLinks.settings("categories")} data-testid="nav-settings">
							<SettingsIcon aria-hidden />
							{m.kharcha_nav_settings()}
						</Link>
					</DropdownMenuItem>
					<LanguageMenuItems />
					{canEnterAdmin(session.permissions) ? <AdminMenuItem /> : null}
				</DropdownMenuGroup>
				<DropdownMenuSeparator />
				<ThemeMenuItems />
				<DropdownMenuSeparator />
				<SignOutMenuItem onSignOut={signOut} />
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
