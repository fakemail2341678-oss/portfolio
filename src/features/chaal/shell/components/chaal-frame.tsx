import { Link, type LinkOptions, useNavigate, useRouterState } from "@tanstack/react-router";
import {
	BookOpenIcon,
	ChartSplineIcon,
	HouseIcon,
	InfoIcon,
	type LucideIcon,
	MedalIcon,
	MenuIcon,
	PuzzleIcon,
	SearchIcon,
	SettingsIcon,
	SwordsIcon,
	TrophyIcon,
	TvIcon,
	UsersIcon,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { DbScope } from "@/components/layout/db-scope";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { NavigationProgress } from "@/components/layout/navigation-progress";
import { ConsentSettingsButton } from "@/components/layout/observability";
import { ThemeToggle } from "@/components/layout/theme";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useShellShortcuts, useShortcutLabel } from "@/hooks/use-shortcuts";
import { m } from "@/paraglide/messages";
import { chaalLinks } from "../../links";
import { useLiveEvents } from "../../live/hooks/use-live-events";
import { useImportLocalGames } from "../../local/hooks/use-local-games";
import { useImportPuzzleAttempts } from "../../puzzles/hooks/use-attempts";
import {
	PreferencesContext,
	useImportLocalPreferences,
	useLivePreferences,
} from "../../settings/hooks/use-preferences";
import { useLiveNotices } from "../hooks/use-live-notices";
import { useZen, useZenKey } from "../hooks/use-zen";
import { ChaalWordmark } from "./chaal-mark";
import { ChaalPalette } from "./chaal-palette";
import { ChaalUserMenu } from "./chaal-user-menu";
import { FairPlayBanner } from "./fair-play-banner";
import { NoticeBell, PlayBadge } from "./live-notices-menu";
import { ChaalNoticeBanner } from "./notice-banner";
import { ChaalShortcutsDialog } from "./shortcuts-dialog";

/**
 * Chaal's sections: the top bar's links on wide screens, the tab bar on phones (PLAN Task
 * 73: Play, Puzzles, Analysis, Watch, More). A link arrives with its route (PLAN 13.3):
 * Home, Play (Task 76), Puzzles (Task 80), Analysis (Task 75) and Watch (Task 82). A section
 * whose pages live under more than one path names the others in `also` (Watch: the broadcasts).
 */
const SECTIONS: ReadonlyArray<{
	link: LinkOptions;
	label: () => string;
	icon: LucideIcon;
	exact?: boolean;
	also?: RegExp;
	testId: string;
}> = [
	{ link: chaalLinks.home(), label: m.chaal_nav_home, icon: HouseIcon, exact: true, testId: "chaal-nav-home" },
	{ link: chaalLinks.play(), label: m.chaal_nav_play, icon: SwordsIcon, testId: "chaal-nav-play" },
	{ link: chaalLinks.puzzles(), label: m.chaal_nav_puzzles, icon: PuzzleIcon, testId: "chaal-nav-puzzles" },
	{ link: chaalLinks.analysis(), label: m.chaal_nav_analysis, icon: ChartSplineIcon, testId: "chaal-nav-analysis" },
	{
		link: chaalLinks.watch(),
		label: m.chaal_nav_watch,
		icon: TvIcon,
		also: /^(\/ne)?\/app\/chaal\/broadcasts(\/|$)/,
		testId: "chaal-nav-watch",
	},
];

/** A section's link is current on its other paths too (Link marks its own path). */
function useAlsoCurrent(also: RegExp | undefined): "page" | undefined {
	const pathname = useRouterState({ select: (state) => state.location.pathname });
	return also?.test(pathname) ? "page" : undefined;
}

/** A section's link, current on its own path (the router's mark) and on its other paths. */
function SectionLink({
	section,
	className,
	testId,
	children,
}: {
	section: (typeof SECTIONS)[number];
	className: string;
	/** The top bar's links have test ids; the tab bar's don't (one id, one element). */
	testId?: string;
	children: ReactNode;
}) {
	const also = useAlsoCurrent(section.also);
	return (
		<Link
			{...section.link}
			activeOptions={{ exact: section.exact ?? false }}
			{...(also ? { "aria-current": also } : {})}
			className={className}
			data-testid={testId}
		>
			{children}
		</Link>
	);
}

const focusRing = "outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

/** The pages behind "More" on phones, and in the footer everywhere. */
const MORE: ReadonlyArray<{ link: LinkOptions; label: () => string; icon: LucideIcon; testId: string }> = [
	{ link: chaalLinks.players(), label: m.chaal_nav_players, icon: TrophyIcon, testId: "chaal-more-players" },
	{
		link: chaalLinks.tournaments(),
		label: m.chaal_tournaments_title,
		icon: MedalIcon,
		testId: "chaal-more-tournaments",
	},
	{ link: chaalLinks.teams(), label: m.chaal_teams_title, icon: UsersIcon, testId: "chaal-more-teams" },
	{ link: chaalLinks.studies(), label: m.chaal_studies_title, icon: BookOpenIcon, testId: "chaal-more-studies" },
	{ link: chaalLinks.settings(), label: m.chaal_settings_title, icon: SettingsIcon, testId: "chaal-more-settings" },
	{ link: chaalLinks.about(), label: m.chaal_about_title, icon: InfoIcon, testId: "chaal-more-about" },
];

/**
 * The top bar (the contract's first viewport): 58 px, the wordmark, the sections with a 2 px
 * ink underline on the current one, and at the end the palette, language (from `lg`; the
 * footer has it below), theme and the account. Ruled off from the page with a heavy rule.
 */
function ChaalHeader({ onOpenPalette }: { onOpenPalette: () => void }) {
	const shortcut = useShortcutLabel("Mod+K");
	return (
		<header className="sticky top-0 z-40 border-ch-ink border-b-2 bg-ch-ground" data-testid="chaal-header">
			<div className="flex h-[3.625rem] items-center gap-4 px-4 sm:px-6 lg:gap-8 lg:px-8">
				<Link {...chaalLinks.home()} className={`-mx-1 px-1 py-1 ${focusRing}`} data-testid="chaal-home-link">
					<ChaalWordmark />
					<span className="sr-only">{m.chaal_nav_home()}</span>
				</Link>
				<nav aria-label={m.chaal_nav_label()} className="max-md:hidden land:block">
					<ul className="flex items-center gap-1">
						{SECTIONS.map((section) => (
							<li key={section.testId}>
								<SectionLink
									section={section}
									testId={section.testId}
									className={`relative block whitespace-nowrap px-2 py-[1.125rem] text-ch-muted transition-colors hover:text-ch-ink aria-[current=page]:text-ch-ink aria-[current=page]:shadow-[inset_0_-2px_0_var(--ch-ink)] ${focusRing}`}
								>
									{section.label()}
									{section.testId === "chaal-nav-play" ? <PlayBadge /> : null}
								</SectionLink>
							</li>
						))}
					</ul>
				</nav>
				<div className="ms-auto flex items-center gap-1">
					<Button
						variant="ghost"
						size="sm"
						onClick={onOpenPalette}
						className="gap-2 text-ch-muted"
						data-testid="chaal-search"
					>
						<SearchIcon aria-hidden />
						<span className="sr-only lg:not-sr-only">{m.chaal_search()}</span>
						<Kbd className="max-lg:hidden" aria-hidden>
							{shortcut}
						</Kbd>
					</Button>
					<LanguageSwitcher className="max-lg:hidden" />
					{/* On a phone the account menu holds the theme, which leaves room for the bell (Task 78). */}
					<span className="max-sm:hidden">
						<ThemeToggle />
					</span>
					<NoticeBell />
					<ChaalUserMenu />
				</div>
			</div>
		</header>
	);
}

/** "More" on phones: the pages that aren't tabs, search and the shortcuts' palette. */
function MoreSheet({ onOpenPalette }: { onOpenPalette: () => void }) {
	const [open, setOpen] = useState(false);
	return (
		<Sheet open={open} onOpenChange={setOpen}>
			<SheetTrigger
				className={`flex flex-1 flex-col items-center justify-center gap-1 text-[0.6875rem] text-ch-muted ${focusRing}`}
				data-testid="chaal-more"
			>
				<MenuIcon aria-hidden className="size-5" />
				{m.chaal_nav_more()}
			</SheetTrigger>
			<SheetContent side="bottom" className="pb-[calc(1rem+env(safe-area-inset-bottom))]">
				<SheetHeader>
					<SheetTitle className="ch-display text-ch-head">{m.chaal_nav_more()}</SheetTitle>
					<SheetDescription className="sr-only">{m.chaal_more_description()}</SheetDescription>
				</SheetHeader>
				<ul className="flex flex-col px-4">
					{MORE.map((item) => {
						const Icon = item.icon;
						return (
							<li key={item.testId} className="ch-hairline">
								<Link
									{...item.link}
									onClick={() => setOpen(false)}
									className={`flex items-center gap-3 py-3.5 ${focusRing}`}
									data-testid={item.testId}
								>
									<Icon aria-hidden className="size-5 text-ch-muted" />
									{item.label()}
								</Link>
							</li>
						);
					})}
					<li className="ch-hairline">
						<button
							type="button"
							onClick={() => {
								setOpen(false);
								onOpenPalette();
							}}
							className={`flex w-full items-center gap-3 py-3.5 text-start ${focusRing}`}
						>
							<SearchIcon aria-hidden className="size-5 text-ch-muted" />
							{m.chaal_search()}
						</button>
					</li>
				</ul>
				<div className="px-4 pt-2">
					<LanguageSwitcher />
				</div>
			</SheetContent>
		</Sheet>
	);
}

/**
 * The phone's tab bar: rendered by the server like the rest and hidden by CSS from `md` up,
 * so nothing moves when the page hydrates. The page keeps its height clear.
 */
function ChaalTabBar({ onOpenPalette }: { onOpenPalette: () => void }) {
	return (
		<nav
			aria-label={m.chaal_tabs_label()}
			className="fixed inset-x-0 bottom-0 z-40 border-ch-ink border-t-2 bg-ch-ground pb-[env(safe-area-inset-bottom)] md:hidden land:hidden"
			data-testid="chaal-tab-bar"
		>
			<ul className="grid h-14 auto-cols-fr grid-flow-col">
				{SECTIONS.map((section) => {
					const Icon = section.icon;
					return (
						<li key={section.testId} className="flex">
							<SectionLink
								section={section}
								className={`flex flex-1 flex-col items-center justify-center gap-1 text-[0.6875rem] text-ch-muted aria-[current=page]:font-semibold aria-[current=page]:text-ch-ink ${focusRing}`}
							>
								<span className="relative">
									<Icon aria-hidden className="size-5" />
									{section.testId === "chaal-nav-play" ? <PlayBadge /> : null}
								</span>
								{section.label()}
							</SectionLink>
						</li>
					);
				})}
				<li className="flex">
					<MoreSheet onOpenPalette={onOpenPalette} />
				</li>
			</ul>
		</nav>
	);
}

const footerLink = `underline-offset-4 hover:text-ch-ink hover:underline ${focusRing}`;

/**
 * The footer (PLAN 13.6, "Not a copy"): "Powered by Lichess, not affiliated" on every page,
 * the about page, the credits and the engine's source, the other language on phones, and
 * the analytics choice.
 */
function ChaalFooter() {
	return (
		<footer className="border-ch-hair border-t text-ch-muted text-sm" data-testid="chaal-footer">
			<div className="flex flex-col gap-3 px-4 py-6 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
				<p>
					{m.chaal_footer_powered_before()}
					<a href="https://lichess.org" rel="noopener" className={`text-ch-ink underline ${focusRing}`}>
						Lichess
					</a>
					{m.chaal_footer_powered_after()}
				</p>
				{/* "More" is a phone's tab: from md the top bar has no way to these pages but here. */}
				<nav aria-label={m.chaal_nav_more()} className="flex flex-wrap items-center gap-x-5 gap-y-2">
					{MORE.filter((each) => each.testId !== "chaal-more-about").map((each) => (
						<Link key={each.testId} {...each.link} className={footerLink}>
							{each.label()}
						</Link>
					))}
				</nav>
				<div className="flex flex-wrap items-center gap-x-5 gap-y-2">
					<Link {...chaalLinks.about()} className={footerLink}>
						{m.chaal_about_title()}
					</Link>
					<Link {...chaalLinks.about("credits")} className={footerLink}>
						{m.chaal_footer_credits()}
					</Link>
					<Link {...chaalLinks.about("stockfish")} className={footerLink}>
						{m.chaal_footer_engine_source()}
					</Link>
					<LanguageSwitcher className="lg:hidden" />
					<ConsentSettingsButton />
				</div>
			</div>
		</footer>
	);
}

/**
 * Chaal's frame on every page (PLAN Task 73): the top bar, the admin's notice, the page, the
 * footer, and on phones the tab bar, whose height the page keeps clear. The palette (⌘K) and
 * the shortcuts (`?`) open from anywhere. A player connected for play follows their Lichess
 * events from every page (Task 77), with the bell, the count on Play and toasts (Task 78).
 * Zen mode on a game's page leaves the game alone: no bars, notices or footer (Task 78).
 * The page renders its own <main>.
 */
export function ChaalFrame({ children }: { children: ReactNode }) {
	// TanStack DB for every page and dialog of Chaal (decisions 0189, 0336): an analysis saved
	// or deleted, a local game deleted and a preference changed show before the server answers.
	return (
		<DbScope>
			<PreferencesFrame>
				<FrameBody>{children}</FrameBody>
			</PreferencesFrame>
		</DbScope>
	);
}

/** Hands every board the session's preferences with the change being sent, worked out once. */
function PreferencesFrame({ children }: { children: ReactNode }) {
	return <PreferencesContext value={useLivePreferences()}>{children}</PreferencesContext>;
}

/** The frame itself. */
function FrameBody({ children }: { children: ReactNode }) {
	const [paletteOpen, setPaletteOpen] = useState(false);
	const [shortcutsOpen, setShortcutsOpen] = useState(false);
	useImportLocalPreferences();
	useImportLocalGames();
	useImportPuzzleAttempts();
	useLiveEvents();
	useLiveNotices();
	useZenKey();
	const { zen, playing } = useZen();
	const navigate = useNavigate();
	useShellShortcuts({
		palette: () => setPaletteOpen((open) => !open),
		help: () => setShortcutsOpen(true),
		home: () => void navigate(chaalLinks.home()),
		go: [
			{ keys: ["G", "P"], name: m.chaal_nav_play(), run: () => void navigate(chaalLinks.play()) },
			// T for tactics: the puzzles (Task 119a's walkthrough; P is Play's).
			{ keys: ["G", "T"], name: m.chaal_nav_puzzles(), run: () => void navigate(chaalLinks.puzzles()) },
			{ keys: ["G", "A"], name: m.chaal_nav_analysis(), run: () => void navigate(chaalLinks.analysis()) },
			{ keys: ["G", "W"], name: m.chaal_nav_watch(), run: () => void navigate(chaalLinks.watch()) },
		],
	});
	const openPalette = () => setPaletteOpen(true);
	return (
		<div
			className={`flex min-h-dvh flex-col bg-ch-ground text-ch-ink ${zen ? "" : "max-md:pb-[calc(3.5rem+env(safe-area-inset-bottom))] land:pb-0"}`}
			data-testid="chaal-frame"
			data-zen={zen || undefined}
		>
			<NavigationProgress />
			{zen ? null : (
				<>
					<ChaalHeader onOpenPalette={openPalette} />
					{/* A phone on its side has no height to spare beside a game: the notices wait for the other pages. */}
					<div className={playing ? "land:hidden" : undefined}>
						<ChaalNoticeBanner />
						<FairPlayBanner />
					</div>
				</>
			)}
			<div className="flex flex-1 flex-col">{children}</div>
			{zen ? null : (
				<>
					<ChaalFooter />
					<ChaalTabBar onOpenPalette={openPalette} />
				</>
			)}
			<ChaalPalette open={paletteOpen} onOpenChange={setPaletteOpen} onOpenShortcuts={() => setShortcutsOpen(true)} />
			<ChaalShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
		</div>
	);
}
