import { Link, type LinkOptions, useLocation } from "@tanstack/react-router";
import { LanguagesIcon, LayoutDashboardIcon, LogInIcon, LogOutIcon, UserIcon, UserPlusIcon } from "lucide-react";
import { useId } from "react";
import { isTheme, THEME_ICONS, THEME_LABELS } from "@/components/layout/theme";
import {
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
} from "@/components/ui/dropdown-menu";
import { THEMES } from "@/lib/stores/preferences";
import { useTheme } from "@/lib/stores/use-stores";
import { m } from "@/paraglide/messages";
import { getLocale, type Locale, locales, localizeHref } from "@/paraglide/runtime";

/*
 * The items every user menu shares (decision 0313): the admin's, the apps' and each
 * product's menu is its own trigger and its own items around these. They take what they
 * show as props (who is signed in, where the account lives, what signing out does), so the
 * kit knows no feature.
 */

const LANGUAGE_NAMES: Record<Locale, () => string> = { en: m.language_en, ne: m.language_ne };

/** The menu's heading: who is signed in, and a second line (their email) when there is one. */
export function UserMenuLabel({ name, detail }: { name: string; detail?: string }) {
	return (
		<DropdownMenuLabel className="flex flex-col gap-0.5 font-normal">
			<span className="truncate font-medium">{name}</span>
			{detail ? <span className="truncate text-caption text-muted-foreground">{detail}</span> : null}
		</DropdownMenuLabel>
	);
}

/**
 * The account's page, or for a guest (0185) the sign-up that keeps their data and the
 * sign-in for a guest who already has an account (0397).
 */
export function AccountMenuItem({
	guest,
	account,
	signUp,
	signIn,
}: {
	guest: boolean;
	account: LinkOptions;
	signUp: LinkOptions;
	signIn: LinkOptions;
}) {
	return guest ? (
		<>
			<DropdownMenuItem asChild>
				<Link {...signUp} data-testid="nav-upgrade">
					<UserPlusIcon aria-hidden />
					{m.guest_create_account()}
				</Link>
			</DropdownMenuItem>
			<DropdownMenuItem asChild>
				<Link {...signIn} data-testid="nav-sign-in">
					<LogInIcon aria-hidden />
					{m.nav_login()}
				</Link>
			</DropdownMenuItem>
		</>
	) : (
		<DropdownMenuItem asChild>
			<Link {...account} data-testid="nav-account">
				<UserIcon aria-hidden />
				{m.nav_account()}
			</Link>
		</DropdownMenuItem>
	);
}

/** The other languages, each a full load: the server renders the page in it (like the language switcher). */
export function LanguageMenuItems() {
	const location = useLocation();
	return locales
		.filter((locale) => locale !== getLocale())
		.map((locale) => (
			<DropdownMenuItem key={locale} asChild>
				<a href={localizeHref(location.href, { locale })} hrefLang={locale}>
					<LanguagesIcon aria-hidden />
					{m.command_language({ language: LANGUAGE_NAMES[locale]() })}
				</a>
			</DropdownMenuItem>
		));
}

/** The admin area. The menu shows it only to who may enter it (`canEnterAdmin`); the routes check again. */
export function AdminMenuItem() {
	return (
		<DropdownMenuItem asChild>
			<Link to="/admin">
				<LayoutDashboardIcon aria-hidden />
				{m.nav_admin()}
			</Link>
		</DropdownMenuItem>
	);
}

/** The theme, as a labelled radio group: light, dark or the system's. */
export function ThemeMenuItems() {
	const { theme, setTheme } = useTheme();
	const labelId = useId();
	return (
		<>
			<DropdownMenuLabel id={labelId} className="text-caption text-muted-foreground">
				{m.theme_label()}
			</DropdownMenuLabel>
			<DropdownMenuRadioGroup
				aria-labelledby={labelId}
				value={theme}
				onValueChange={(value) => isTheme(value) && setTheme(value)}
			>
				{THEMES.map((option) => {
					const Icon = THEME_ICONS[option];
					return (
						<DropdownMenuRadioItem key={option} value={option}>
							<Icon aria-hidden />
							{THEME_LABELS[option]()}
						</DropdownMenuRadioItem>
					);
				})}
			</DropdownMenuRadioGroup>
		</>
	);
}

/** Signing out; where it lands is the caller's (`useSignOut({ signedOutTo })`). */
export function SignOutMenuItem({ onSignOut }: { onSignOut: () => unknown }) {
	return (
		<DropdownMenuItem onSelect={() => void onSignOut()} data-testid="sign-out">
			<LogOutIcon aria-hidden />
			{m.nav_logout()}
		</DropdownMenuItem>
	);
}
