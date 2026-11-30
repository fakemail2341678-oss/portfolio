import { Link, type LinkOptions, useNavigate } from "@tanstack/react-router";
import {
	BookmarkIcon,
	ClapperboardIcon,
	CompassIcon,
	HouseIcon,
	InfoIcon,
	type LucideIcon,
	SparklesIcon,
	TvIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { DbScope } from "@/components/layout/db-scope";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { NavigationProgress } from "@/components/layout/navigation-progress";
import { ConsentSettingsButton } from "@/components/layout/observability";
import { ShellShortcuts } from "@/components/layout/shell-shortcuts";
import { ThemeToggle } from "@/components/layout/theme";
import { m } from "@/paraglide/messages";
import { CardTogglesProvider } from "../../library/components/save-button";
import { SavedContext, useLiveSaved } from "../../library/hooks/use-saved";
import { marqueeLinks } from "../../links";
import { MarqueeBell } from "../../schedule/components/bell-menu";
import { MarqueeSearchButton } from "../../search/components/search-button";
import { MarqueeGuestBanner } from "./guest-banner";
import { MarqueeWordmark } from "./marquee-mark";
import { MarqueeUserMenu } from "./marquee-user-menu";
import { MarqueeNoticeBanner } from "./notice-banner";

/**
 * Marquee's sections: the top mask's links on wide screens, the tab bar on phones.
 * A link arrives with its route (PLAN 12.3): Home and About (Task 61), the hubs (Task 62),
 * Discover (Task 66), My List (Task 67). About isn't in the tab bar: the footer links it on
 * every page. My List is in the top mask from `lg` (the account menu has it below).
 */
const SECTIONS: ReadonlyArray<{
	link: LinkOptions;
	label: () => string;
	icon: LucideIcon;
	exact?: boolean;
	testId: string;
	/** In the phone's tab bar too. */
	tab?: false;
	/** In the top mask only from `lg` (`xl` for About, decision 0240): below it the footer or the account menu has it. */
	wide?: "lg" | "xl";
}> = [
	{ link: marqueeLinks.home(), label: m.marquee_nav_home, icon: HouseIcon, exact: true, testId: "marquee-nav-home" },
	{
		link: marqueeLinks.hub("movies"),
		label: m.marquee_hub_movies,
		icon: ClapperboardIcon,
		testId: "marquee-nav-movies",
	},
	{ link: marqueeLinks.hub("series"), label: m.marquee_hub_series, icon: TvIcon, testId: "marquee-nav-series" },
	{ link: marqueeLinks.hub("anime"), label: m.marquee_hub_anime, icon: SparklesIcon, testId: "marquee-nav-anime" },
	{ link: marqueeLinks.discover(), label: m.marquee_nav_discover, icon: CompassIcon, testId: "marquee-nav-discover" },
	{
		link: marqueeLinks.library(),
		label: m.marquee_my_list,
		icon: BookmarkIcon,
		testId: "marquee-nav-library",
		wide: "lg",
	},
	{
		link: marqueeLinks.about(),
		label: m.marquee_nav_about,
		icon: InfoIcon,
		testId: "marquee-nav-about",
		tab: false,
		wide: "xl",
	},
];

const focusRing = "outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

/**
 * The top mask (decision 0232): always solid, 60 px, the wordmark at the start, the
 * sections beside it, search, language (from `lg`; the footer has it below), theme and
 * account at the end. Nothing in it sits on
 * a picture, so it never needs a scrim.
 */
function MarqueeHeader() {
	return (
		<header className="sticky top-0 z-40 bg-pd-mask text-pd-ink" data-testid="marquee-header">
			<div className="flex h-15 items-center gap-4 px-4 sm:px-6 lg:gap-6 lg:px-8">
				<Link {...marqueeLinks.home()} className={`-mx-1 px-1 py-1 ${focusRing}`} data-testid="marquee-home-link">
					<MarqueeWordmark />
					<span className="sr-only">{m.marquee_nav_home()}</span>
				</Link>
				<nav aria-label={m.marquee_nav_label()} className="max-md:hidden">
					<ul className="flex items-center gap-1">
						{SECTIONS.map((section) => (
							<li
								key={section.testId}
								className={section.wide === "xl" ? "max-xl:hidden" : section.wide ? "max-lg:hidden" : undefined}
							>
								<Link
									{...section.link}
									activeOptions={{ exact: section.exact ?? false }}
									className={`block whitespace-nowrap px-2 py-2 text-pd-muted lg:px-3 text-sm transition-colors hover:text-pd-ink aria-[current=page]:text-pd-ink aria-[current=page]:shadow-[inset_0_-2px_0_var(--pd-action)] ${focusRing}`}
									data-testid={section.testId}
								>
									{section.label()}
								</Link>
							</li>
						))}
					</ul>
				</nav>
				<div className="ms-auto flex items-center gap-1">
					<MarqueeSearchButton />
					<LanguageSwitcher className="max-lg:hidden" />
					<ThemeToggle />
					<MarqueeBell />
					<MarqueeUserMenu />
				</div>
			</div>
		</header>
	);
}

/**
 * The phone's tab bar, fixed to the bottom mask. Rendered by the server like the
 * rest, and hidden by CSS from `md` up, so nothing moves when the page hydrates.
 */
function MarqueeTabBar() {
	return (
		<nav
			aria-label={m.marquee_tabs_label()}
			className="fixed inset-x-0 bottom-0 z-40 bg-pd-mask pb-[env(safe-area-inset-bottom)] md:hidden"
			data-testid="marquee-tab-bar"
		>
			<ul className="grid h-14 auto-cols-fr grid-flow-col">
				{SECTIONS.filter((section) => section.tab !== false).map((section) => {
					const Icon = section.icon;
					return (
						<li key={section.testId} className="flex">
							<Link
								{...section.link}
								activeOptions={{ exact: section.exact ?? false }}
								className={`flex flex-1 flex-col items-center justify-center gap-1 text-[0.6875rem] text-pd-muted aria-[current=page]:text-pd-ink ${focusRing}`}
							>
								<Icon aria-hidden className="size-5" />
								{section.label()}
							</Link>
						</li>
					);
				})}
			</ul>
		</nav>
	);
}

/**
 * The footer, in the mask: the notice page, the schedule, the other language on
 * phones, and the analytics choice. Marquee is the owner's own, so it names no
 * catalogue provider (decision 0249).
 */
function MarqueeFooter() {
	return (
		<footer className="bg-pd-mask text-pd-muted text-sm" data-testid="marquee-footer">
			<div className="flex flex-col gap-4 px-4 py-8 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
				<MarqueeWordmark className="text-pd-ink" />
				<div className="flex flex-wrap items-center gap-x-5 gap-y-2">
					<Link {...marqueeLinks.about()} className={`underline-offset-4 hover:underline ${focusRing}`}>
						{m.marquee_footer_about()}
					</Link>
					<Link {...marqueeLinks.schedule()} className={`underline-offset-4 hover:underline ${focusRing}`}>
						{m.marquee_schedule_title()}
					</Link>
					<LanguageSwitcher className="lg:hidden" />
					<ConsentSettingsButton />
				</div>
			</div>
		</footer>
	);
}

/**
 * Marquee's frame on every page (PLAN Task 61): the top mask, the page, the footer,
 * and on phones the tab bar, whose height the page keeps clear. The page renders its
 * own <main>. The key map's shell keys (decision 0311): the search button binds Mod+K and /.
 */
export function MarqueeFrame({ children }: { children: ReactNode }) {
	// TanStack DB for every page and dialog of Marquee (decisions 0189, 0333): a save, a mark, a
	// Remove, a profile and the bell show before the server answers.
	return (
		<DbScope>
			<SavedFrame>{children}</SavedFrame>
		</DbScope>
	);
}

/** The frame itself, handing every button what the profile saved, worked out once. */
function SavedFrame({ children }: { children: ReactNode }) {
	const navigate = useNavigate();
	return (
		<SavedContext value={useLiveSaved()}>
			<CardTogglesProvider>
				<div
					className="flex min-h-dvh flex-col bg-pd-ground text-pd-ink max-md:pb-[calc(3.5rem+env(safe-area-inset-bottom))]"
					data-testid="marquee-frame"
				>
					<NavigationProgress />
					<MarqueeHeader />
					<MarqueeNoticeBanner />
					<MarqueeGuestBanner />
					<div className="flex flex-1 flex-col">{children}</div>
					<MarqueeFooter />
					<MarqueeTabBar />
					<ShellShortcuts
						home={() => void navigate(marqueeLinks.home())}
						go={[
							{ keys: ["G", "M"], name: m.marquee_hub_movies(), run: () => void navigate(marqueeLinks.hub("movies")) },
							{ keys: ["G", "S"], name: m.marquee_hub_series(), run: () => void navigate(marqueeLinks.hub("series")) },
							{ keys: ["G", "A"], name: m.marquee_hub_anime(), run: () => void navigate(marqueeLinks.hub("anime")) },
							{ keys: ["G", "L"], name: m.marquee_my_list(), run: () => void navigate(marqueeLinks.library()) },
						]}
					/>
				</div>
			</CardTogglesProvider>
		</SavedContext>
	);
}
