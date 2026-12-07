import { useNavigate, useRouterState } from "@tanstack/react-router";
import { ClockIcon, LayoutDashboardIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { CommandPalette, PreferenceCommands } from "@/components/navigation/command-palette";
import { CommandGroup, CommandItem, CommandSeparator } from "@/components/ui/command";
import { permittedCommands } from "@/features/admin/commands";
import { ADMIN_SIGNED_OUT_TO } from "@/features/admin/constants";
import {
	ADMIN_GROUP_LABELS,
	ADMIN_GROUPS,
	ADMIN_SECTIONS,
	type AdminPath,
	permittedSections,
} from "@/features/admin/lib/sections";
import { usePermissions } from "@/hooks/use-can";
import { useSignOut } from "@/hooks/use-sign-out";
import { m } from "@/paraglide/messages";

const RECENT_KEY = "admin-recent-pages";
const RECENT_MAX = 5;

/**
 * Recently opened admin pages, newest first: a per-browser convenience in
 * localStorage, so every access is wrapped (private windows and blocked storage throw).
 */
const readRecent = (): string[] => {
	try {
		const value: unknown = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? "[]");
		return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
	} catch {
		return [];
	}
};

const rememberRecent = (path: string) => {
	try {
		const next = [path, ...readRecent().filter((item) => item !== path)].slice(0, RECENT_MAX);
		window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
	} catch {
		// Storage unavailable: the palette simply shows no recent pages.
	}
};

/**
 * The admin command palette (cmdk; decision 0165, which replaced the 0140 recipe):
 * recent pages, every section and feature action the user may open (the same
 * permission filter as the sidebar; routes and server functions check again),
 * theme, language and sign out. Sections are listed under their sidebar group, whose
 * name they also match ("Marquee settings"), so the products' Overview and Settings
 * tell apart (decision 0320).
 */
export function AdminPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
	const navigate = useNavigate();
	const permissions = usePermissions();
	const signOut = useSignOut({ signedOutTo: ADMIN_SIGNED_OUT_TO });
	const pathname = useRouterState({ select: (state) => state.location.pathname });
	const sections = permittedSections(permissions);
	const commands = permittedCommands(permissions);
	const dashboard = { to: "/admin" as const, label: m.admin_nav_dashboard, icon: LayoutDashboardIcon };
	const pages = [dashboard, ...sections];
	const groups = ADMIN_GROUPS.map((group) => ({
		group,
		label: ADMIN_GROUP_LABELS[group](),
		sections: sections.filter((section) => section.group === group),
	})).filter((group) => group.sections.length > 0);
	const [recent, setRecent] = useState<string[]>([]);

	// Remember admin pages as they are opened (only the palette's own targets).
	useEffect(() => {
		if (pathname === "/admin" || ADMIN_SECTIONS.some((section) => section.to === pathname)) rememberRecent(pathname);
	}, [pathname]);

	useEffect(() => {
		if (open) setRecent(readRecent());
	}, [open]);

	const run = (action: () => void) => {
		onOpenChange(false);
		action();
	};
	const go = (to: AdminPath | "/admin") => run(() => void navigate({ to, viewTransition: true }));
	const recentPages = recent
		.filter((path) => path !== pathname)
		.flatMap((path) => pages.filter((page) => page.to === path));

	return (
		<CommandPalette open={open} onOpenChange={onOpenChange}>
			{recentPages.length > 0 ? (
				<CommandGroup heading={m.command_group_recent()}>
					{recentPages.map((page) => (
						<CommandItem
							key={page.to}
							value={`recent ${page.to}`}
							keywords={[page.label()]}
							onSelect={() => go(page.to)}
						>
							<ClockIcon aria-hidden />
							<span>{page.label()}</span>
						</CommandItem>
					))}
				</CommandGroup>
			) : null}
			<CommandGroup heading={m.command_group_pages()}>
				<CommandItem value={dashboard.to} keywords={[dashboard.label()]} onSelect={() => go(dashboard.to)}>
					<dashboard.icon aria-hidden />
					<span>{dashboard.label()}</span>
				</CommandItem>
			</CommandGroup>
			{groups.map(({ group, label, sections: items }) => (
				<CommandGroup key={group} heading={label}>
					{items.map((page) => (
						<CommandItem
							key={page.to}
							value={page.to}
							keywords={[page.label(), label, ...(page.keywords?.().split(" ") ?? [])]}
							onSelect={() => go(page.to)}
						>
							<page.icon aria-hidden />
							<span>{page.label()}</span>
						</CommandItem>
					))}
				</CommandGroup>
			))}
			{commands.length > 0 ? (
				<CommandGroup heading={m.command_group_actions()}>
					{commands.map((command) => (
						<CommandItem
							key={command.id}
							value={command.id}
							keywords={[command.label(), ...(command.keywords?.().split(" ") ?? [])]}
							onSelect={() => go(command.to)}
						>
							<command.icon aria-hidden />
							<span>{command.label()}</span>
						</CommandItem>
					))}
				</CommandGroup>
			) : null}
			<CommandSeparator />
			<PreferenceCommands run={run} onSignOut={signOut} />
		</CommandPalette>
	);
}
