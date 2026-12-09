import { Link, useNavigate } from "@tanstack/react-router";
import { BrandName } from "@/components/brand/brand";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { NavigationProgress } from "@/components/layout/navigation-progress";
import { ShellShortcuts } from "@/components/layout/shell-shortcuts";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UserMenu } from "@/components/navigation/user-menu";
import { Button } from "@/components/ui/button";
import { useSession } from "@/hooks/use-session";
import { canEnterAdmin } from "@/lib/session";
import { m } from "@/paraglide/messages";

/**
 * The compact header of signed-in pages outside the admin area (the account page;
 * the apps later): the brand, the admin area when the user may enter it, language,
 * theme and the user menu (account, sign out), and the key map's shell keys (G H is the
 * account page, decision 0311).
 */
export function AppHeader() {
	const session = useSession();
	const navigate = useNavigate();
	const admin = session && canEnterAdmin(session.permissions);
	return (
		<>
			<NavigationProgress />
			<ShellShortcuts home={() => void navigate({ to: "/account" })} />
			<header className="sticky top-0 z-20 border-b bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
				<div className="mx-auto flex h-12 max-w-5xl items-center gap-2 px-4">
					<Link to="/" className="me-auto rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
						<BrandName />
					</Link>
					{admin ? (
						<nav aria-label={m.nav_label()}>
							<Button asChild variant="ghost" size="sm">
								<Link to="/admin">{m.nav_admin()}</Link>
							</Button>
						</nav>
					) : null}
					<LanguageSwitcher />
					<ThemeToggle />
					<UserMenu signedOutTo="/login" />
				</div>
			</header>
		</>
	);
}
