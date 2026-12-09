import { ChevronsUpDownIcon } from "lucide-react";
import { UserAvatar } from "@/components/data-display/user-avatar";
import { DeferredMenu } from "@/components/navigation/deferred-menu";
import { Button } from "@/components/ui/button";
import { useSession } from "@/hooks/use-session";
import { m } from "@/paraglide/messages";

/** How the user menu shows and where signing out lands (`UserMenu`, `UserDropdownMenu`). */
export type UserMenuOptions = { variant: "compact" | "sidebar"; signedOutTo: string | undefined };

const loadUserMenu = () => import("./user-dropdown-menu").then((module) => module.UserDropdownMenu);

/**
 * The signed-in user's menu: account, the admin area and appearance (when they may
 * enter it), sign out. `variant="sidebar"` shows the name and email next to the
 * avatar (the admin sidebar's footer); "compact" is the avatar alone (headers).
 * A guest (decision 0185) is "Guest", offered an account instead. Renders nothing
 * when signed out. Signing out lands on `signedOutTo`, the section's own page (decision 0396).
 * Its dropdown loads on first use (`DeferredMenu`).
 */
export function UserMenu({
	variant = "compact",
	signedOutTo,
}: {
	variant?: "compact" | "sidebar";
	signedOutTo?: string;
}) {
	const session = useSession();
	if (!session) return null;
	const guest = session.isAnonymous === true;
	// A guest's placeholder address means nothing to them.
	const name = guest ? m.guest_label() : session.user.name;
	const email = guest ? "" : session.user.email;
	return (
		<DeferredMenu
			load={loadUserMenu}
			props={{ variant, signedOutTo }}
			trigger={
				variant === "sidebar" ? (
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
				)
			}
		/>
	);
}
