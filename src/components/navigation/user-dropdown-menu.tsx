import { Link, useLocation } from "@tanstack/react-router";
import { PaletteIcon } from "lucide-react";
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
import type { UserMenuOptions } from "./user-menu";

/** The user menu's dropdown, loaded on first use (`UserMenu`, `DeferredMenu`). */
export function UserDropdownMenu({ variant, signedOutTo, trigger, defaultOpen }: UserMenuOptions & DeferredMenuProps) {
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
		<DropdownMenu modal={false} defaultOpen={defaultOpen}>
			<DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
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
