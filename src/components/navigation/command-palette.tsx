import { useRouterState } from "@tanstack/react-router";
import { useCommandState } from "cmdk";
import { KeyboardIcon, LanguagesIcon, LogOutIcon } from "lucide-react";
import type { ReactNode } from "react";
import { THEME_ICONS, THEME_LABELS } from "@/components/layout/theme";
import {
	CommandDialog,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
} from "@/components/ui/command";
import { THEMES } from "@/lib/stores/preferences";
import { useTheme } from "@/lib/stores/use-stores";
import { m } from "@/paraglide/messages";
import { getLocale, type Locale, locales, localizeHref } from "@/paraglide/runtime";

/*
 * What every command palette shares (decision 0313): the admin's and each product's palette
 * (Ctrl/⌘ K) is this dialog around its own groups, and ends with the same preferences. A
 * palette's `run(action)` closes it, then does the action.
 */

const LANGUAGE_NAMES: Record<Locale, () => string> = { en: m.language_en, ne: m.language_ne };

/**
 * The palette's dialog (cmdk): the search box, the list and its "nothing found", and the
 * palette's groups as children. Pass `value` and `onValueChange` when the palette reads what
 * is typed (a server search), and `selected` and `onSelectedChange` to choose the item Enter
 * runs (cmdk keeps its choice when a server's answers arrive after the typing).
 */
export function CommandPalette({
	open,
	onOpenChange,
	placeholder = m.command_placeholder(),
	value,
	onValueChange,
	selected,
	onSelectedChange,
	children,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	placeholder?: string;
	value?: string;
	onValueChange?: (value: string) => void;
	selected?: string;
	onSelectedChange?: (value: string) => void;
	children: ReactNode;
}) {
	return (
		<CommandDialog
			open={open}
			onOpenChange={onOpenChange}
			title={m.command_title()}
			description={m.command_description()}
			className="top-[18%] translate-y-0 sm:max-w-xl"
			commandProps={selected === undefined ? undefined : { value: selected, onValueChange: onSelectedChange }}
		>
			<CommandInput placeholder={placeholder} value={value} onValueChange={onValueChange} data-testid="command-input" />
			<CommandList>
				{/* Seen, not read: NothingFound says it, since cmdk shows it without a word to a reader. */}
				<CommandEmpty aria-hidden>{m.command_empty()}</CommandEmpty>
				{children}
			</CommandList>
			<NothingFound />
		</CommandDialog>
	);
}

/** Tells a screen reader when nothing matches what was typed (G44, decision 0411), through a status region that stays in the page. */
function NothingFound() {
	const nothing = useCommandState((state) => state.search !== "" && state.filtered.count === 0);
	return (
		<div role="status" className="sr-only" data-testid="command-nothing-found">
			{nothing ? m.command_empty() : null}
		</div>
	);
}

/** Opens the shell's shortcuts dialog (decision 0311). */
export function ShortcutsCommand({
	run,
	onOpenShortcuts,
}: {
	run: (action: () => void) => void;
	onOpenShortcuts: () => void;
}) {
	return (
		<CommandItem value="shortcuts" keywords={[m.shortcuts_title()]} onSelect={() => run(onOpenShortcuts)}>
			<KeyboardIcon aria-hidden />
			<span>{m.shortcuts_title()}</span>
		</CommandItem>
	);
}

/**
 * The last group of every palette: each theme, the other languages (a full load: the server
 * renders the page in it, like the language switcher), and signing out when `onSignOut` is
 * given (a visitor has no session). `children` adds the palette's own last items.
 */
export function PreferenceCommands({
	run,
	onSignOut,
	children,
}: {
	run: (action: () => void) => void;
	onSignOut?: () => unknown;
	children?: ReactNode;
}) {
	const { setTheme } = useTheme();
	const href = useRouterState({ select: (state) => state.location.href });
	return (
		<CommandGroup heading={m.command_group_preferences()}>
			{THEMES.map((theme) => {
				const Icon = THEME_ICONS[theme];
				return (
					<CommandItem
						key={theme}
						value={`theme ${theme}`}
						keywords={[m.theme_label(), THEME_LABELS[theme]()]}
						onSelect={() => run(() => setTheme(theme))}
					>
						<Icon aria-hidden />
						<span>{m.command_theme({ theme: THEME_LABELS[theme]() })}</span>
					</CommandItem>
				);
			})}
			{locales
				.filter((locale) => locale !== getLocale())
				.map((locale) => (
					<CommandItem
						key={locale}
						value={`language ${locale}`}
						keywords={[m.language_switcher_label(), LANGUAGE_NAMES[locale]()]}
						onSelect={() => run(() => window.location.assign(localizeHref(href, { locale })))}
					>
						<LanguagesIcon aria-hidden />
						<span>{m.command_language({ language: LANGUAGE_NAMES[locale]() })}</span>
					</CommandItem>
				))}
			{onSignOut ? (
				<CommandItem value="sign-out" keywords={[m.nav_logout()]} onSelect={() => run(() => void onSignOut())}>
					<LogOutIcon aria-hidden />
					<span>{m.nav_logout()}</span>
				</CommandItem>
			) : null}
			{children}
		</CommandGroup>
	);
}
