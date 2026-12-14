import { useDebouncedValue } from "@tanstack/react-pacer";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { type LinkOptions, useNavigate } from "@tanstack/react-router";
import { ClockIcon, HistoryIcon, SearchIcon, TrendingUpIcon, UserRoundIcon, XIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { PreferenceCommands } from "@/components/navigation/command-palette";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useSession } from "@/hooks/use-session";
import { useSignOut } from "@/hooks/use-sign-out";
import { isAppError } from "@/lib/errors";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import type { HubTitle } from "../../home/types";
import { formatYear } from "../../kit/components/title-card";
import { TmdbImage } from "../../kit/components/tmdb-image";
import { comingLabel } from "../../kit/lib/dates";
import { tmdbImage } from "../../kit/lib/image";
import { MARQUEE_PATHS, marqueeLinks } from "../../links";
import { marqueeRailQueryOptions } from "../../queries";
import { QUERY_MAX } from "../../search";
import { departmentLabel } from "../../title/labels";
import { useMemoryOwner } from "../hooks/use-remember-viewed";
import {
	clearRecentlyViewed,
	clearRecentSearches,
	type RecentlyViewed,
	recentlyViewed,
	recentSearches,
	rememberSearch,
} from "../lib/recent";
import { marqueeSuggestQueryOptions } from "../queries";
import type { PersonHit, SearchHit } from "../types";

/** Fewer letters than this match too much to be worth a call. */
const MIN_QUERY = 2;
const TRENDING = 6;

const mediaLabel = (media: "movie" | "tv") =>
	media === "movie" ? m.marquee_search_kind_movie() : m.marquee_search_kind_series();

function Thumb({ imageBase, path, person }: { imageBase: string; path: string | null; person?: boolean }) {
	return (
		<TmdbImage
			image={tmdbImage(imageBase, path, person ? "profile" : "poster")}
			alt=""
			aspect="poster"
			sizes="2.5rem"
			className="w-10 shrink-0"
			fallback={person ? <UserRoundIcon aria-hidden className="size-4" /> : <span aria-hidden />}
		/>
	);
}

function Row({ title, detail }: { title: string; detail: string }) {
	return (
		<span className="flex min-w-0 flex-col gap-0.5">
			<span className="truncate font-medium">{title}</span>
			{detail ? <span className="truncate text-pd-muted text-xs">{detail}</span> : null}
		</span>
	);
}

const titleDetail = (title: HubTitle) =>
	[mediaLabel(title.media), title.coming ? comingLabel(title.coming) : formatYear(title.year)]
		.filter(Boolean)
		.join(" · ");
const personDetail = (person: PersonHit) =>
	[person.department ? departmentLabel(person.department) : "", person.knownFor.join(", ")].filter(Boolean).join(" · ");

const hitLink = (hit: SearchHit): LinkOptions =>
	hit.media === "person" ? marqueeLinks.person(hit.id) : marqueeLinks.title(hit.media, hit.id, hit.slug);

const viewedLink = (item: RecentlyViewed): LinkOptions =>
	item.media === "person" ? marqueeLinks.person(item.id) : marqueeLinks.title(item.media, item.id, item.slug);

/**
 * Marquee's search overlay (Task 66, decision 0239), opened by the header's Search, Ctrl/⌘ K
 * or `/`. Empty, it shows this browser's recent searches and titles, and what's trending;
 * typed, the first hits of TMDB's multi search after a pause, with "See all results" first,
 * so Enter opens the search page. The arrow keys move through everything (cmdk). Empty, it
 * ends with the preferences every palette has: theme, language and signing out (0397).
 * Loaded only when first opened.
 */
export default function SearchOverlay({
	open,
	onOpenChange,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const navigate = useNavigate();
	const session = useSession();
	const signOut = useSignOut({ signedOutTo: MARQUEE_PATHS.home });
	const locale = getLocale();
	const [typed, setTyped] = useState("");
	const [q] = useDebouncedValue(typed.trim(), { wait: 250 });
	const searching = typed.trim().length >= MIN_QUERY;
	const suggest = useQuery({
		...marqueeSuggestQueryOptions(locale, q),
		enabled: open && q.length >= MIN_QUERY,
		placeholderData: keepPreviousData,
	});
	const trending = useQuery({ ...marqueeRailQueryOptions(locale, "home", "trending"), enabled: open && !searching });
	const [memory, setMemory] = useState<{ searches: string[]; viewed: RecentlyViewed[] }>({ searches: [], viewed: [] });
	// This browser's memory is read each time the overlay opens: a page may have added to it.
	const owner = useMemoryOwner();
	useEffect(() => {
		if (open && owner !== null) setMemory({ searches: recentSearches(owner), viewed: recentlyViewed(owner) });
	}, [open, owner]);

	const close = () => {
		onOpenChange(false);
		setTyped("");
	};
	const go = (link: LinkOptions) => {
		close();
		void navigate(link);
	};
	const run = (action: () => void) => {
		close();
		action();
	};
	const searchFor = (query: string) => {
		if (owner !== null) rememberSearch(owner, query);
		go(marqueeLinks.search(query));
	};

	const hits = searching ? (suggest.data?.hits ?? []) : [];
	const titles = hits.filter((hit): hit is HubTitle => hit.media !== "person");
	const people = hits.filter((hit): hit is PersonHit => hit.media === "person");
	const limited = isAppError(suggest.error) && suggest.error.code === "RATE_LIMITED";
	const imageBase = suggest.data?.imageBase ?? "";

	return (
		<Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
			<DialogContent
				className="top-[10%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl"
				showCloseButton={false}
				data-testid="marquee-search-overlay"
			>
				<DialogHeader className="sr-only">
					<DialogTitle>{m.marquee_search_overlay_title()}</DialogTitle>
					<DialogDescription>{m.marquee_search_overlay_description()}</DialogDescription>
				</DialogHeader>
				<Command shouldFilter={false} loop label={m.marquee_search_overlay_title()}>
					<CommandInput
						value={typed}
						onValueChange={setTyped}
						placeholder={m.marquee_search_placeholder()}
						maxLength={QUERY_MAX}
						className="h-12 text-base"
						data-testid="marquee-search-input"
					/>
					<CommandList className="max-h-[min(30rem,65dvh)] p-1">
						{typed.trim() ? (
							<>
								<CommandGroup>
									<CommandItem
										value="search-all"
										onSelect={() => searchFor(typed.trim())}
										data-testid="marquee-search-all"
									>
										<SearchIcon aria-hidden />
										<span className="truncate">{m.marquee_search_see_all({ q: typed.trim() })}</span>
									</CommandItem>
								</CommandGroup>
								{searching && suggest.isFetching && !suggest.data ? (
									<output className="block px-3 py-4 text-pd-muted text-sm">{m.marquee_search_loading()}</output>
								) : null}
								{limited ? (
									<output className="block px-3 py-4 text-pd-muted text-sm">{m.marquee_search_limited()}</output>
								) : null}
								{searching && suggest.isError && !limited ? (
									<output className="block px-3 py-4 text-pd-muted text-sm">{m.marquee_search_unavailable()}</output>
								) : null}
								{searching && suggest.data && hits.length === 0 && !suggest.isError ? (
									<output className="block px-3 py-4 text-pd-muted text-sm">{m.marquee_search_no_match()}</output>
								) : null}
								{titles.length ? (
									<CommandGroup heading={m.marquee_search_titles()} data-testid="marquee-search-titles">
										{titles.map((hit) => (
											<CommandItem
												key={`${hit.media}:${hit.id}`}
												value={`${hit.media}:${hit.id}`}
												onSelect={() => go(hitLink(hit))}
											>
												<Thumb imageBase={imageBase} path={hit.poster} />
												<Row title={hit.title} detail={titleDetail(hit)} />
											</CommandItem>
										))}
									</CommandGroup>
								) : null}
								{people.length ? (
									<CommandGroup heading={m.marquee_search_people()} data-testid="marquee-search-people">
										{people.map((hit) => (
											<CommandItem
												key={`person:${hit.id}`}
												value={`person:${hit.id}`}
												onSelect={() => go(hitLink(hit))}
											>
												<Thumb imageBase={imageBase} path={hit.profile} person />
												<Row title={hit.name} detail={personDetail(hit)} />
											</CommandItem>
										))}
									</CommandGroup>
								) : null}
							</>
						) : (
							<>
								<CommandEmpty>{m.marquee_search_overlay_description()}</CommandEmpty>
								{memory.searches.length ? (
									<CommandGroup heading={m.marquee_search_recent_searches()} data-testid="marquee-recent-searches">
										{memory.searches.map((query) => (
											<CommandItem key={query} value={`recent:${query}`} onSelect={() => searchFor(query)}>
												<HistoryIcon aria-hidden />
												<span className="truncate">{query}</span>
											</CommandItem>
										))}
										<CommandItem
											value="clear-searches"
											onSelect={() => {
												if (owner !== null) clearRecentSearches(owner);
												setMemory((current) => ({ ...current, searches: [] }));
											}}
											className="text-pd-muted"
										>
											<XIcon aria-hidden />
											<span>{m.marquee_search_clear_searches()}</span>
										</CommandItem>
									</CommandGroup>
								) : null}
								{memory.viewed.length ? (
									<CommandGroup heading={m.marquee_search_recently_viewed()} data-testid="marquee-recently-viewed">
										{memory.viewed.map((item) => (
											<CommandItem
												key={`${item.media}:${item.id}`}
												value={`viewed:${item.media}:${item.id}`}
												onSelect={() => go(viewedLink(item))}
											>
												<Thumb imageBase={item.imageBase} path={item.picture} person={item.media === "person"} />
												<Row
													title={item.name}
													detail={item.media === "person" ? m.marquee_search_kind_person() : mediaLabel(item.media)}
												/>
											</CommandItem>
										))}
										<CommandItem
											value="clear-viewed"
											onSelect={() => {
												if (owner !== null) clearRecentlyViewed(owner);
												setMemory((current) => ({ ...current, viewed: [] }));
											}}
											className="text-pd-muted"
										>
											<ClockIcon aria-hidden />
											<span>{m.marquee_search_clear_viewed()}</span>
										</CommandItem>
									</CommandGroup>
								) : null}
								{trending.data?.titles?.length ? (
									<CommandGroup heading={m.marquee_search_trending()} data-testid="marquee-search-trending">
										{trending.data.titles.slice(0, TRENDING).map((title) => (
											<CommandItem
												key={`${title.media}:${title.id}`}
												value={`trending:${title.media}:${title.id}`}
												onSelect={() => go(marqueeLinks.title(title.media, title.id, title.slug))}
											>
												<TrendingUpIcon aria-hidden />
												<Row title={title.title} detail={titleDetail(title)} />
											</CommandItem>
										))}
									</CommandGroup>
								) : null}
								<PreferenceCommands run={run} onSignOut={session ? signOut : undefined} />
							</>
						)}
					</CommandList>
				</Command>
			</DialogContent>
		</Dialog>
	);
}
