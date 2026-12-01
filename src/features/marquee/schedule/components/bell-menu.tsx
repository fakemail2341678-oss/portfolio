import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { BellIcon, CalendarDaysIcon } from "lucide-react";
import { useState } from "react";
import { useCrudCollection, useLiveRows } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useSession } from "@/hooks/use-session";
import { updateRows } from "@/lib/crud/collection";
import { formatNumber, formatRelativeTimeFrom } from "@/lib/i18n/intl";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import { marqueeLibraryKeys } from "../../keys";
import { TmdbImage } from "../../kit/components/tmdb-image";
import { tmdbImage } from "../../kit/lib/image";
import { marqueeLinks } from "../../links";
import { marqueeInboxRows } from "../collection";
import { episodeRangeLabel } from "../labels";
import { marqueeInboxQueryOptions, marqueeScheduleMutations } from "../queries";
import type { InboxItem } from "../types";

/**
 * The bell in the top mask (PLAN Task 68, decision 0241), for a session: new episodes of
 * the series the profile follows. The layout loaded it, so the count renders with the
 * page. Opening it marks what it shows read, at once (decision 0333); the dots stay until it
 * closes, so the viewer still sees what was new.
 */

const focusRing = "outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

function Item({
	item,
	imageBase,
	fresh,
	now,
	onPick,
}: {
	item: InboxItem;
	imageBase: string;
	fresh: boolean;
	now: string;
	onPick: () => void;
}) {
	return (
		<li>
			<Link
				{...marqueeLinks.watch("tv", item.tmdbId, item.slug, { season: item.season, episode: item.episode })}
				onClick={onPick}
				className={cn("group flex items-center gap-3 px-4 py-2.5 hover:bg-pd-ground-2", focusRing)}
				data-testid="inbox-item"
			>
				<span className="block w-10 shrink-0">
					<TmdbImage
						image={tmdbImage(imageBase, item.poster, "poster")}
						alt=""
						label={item.title}
						aspect="poster"
						sizes="2.5rem"
					/>
				</span>
				<span className="flex min-w-0 flex-1 flex-col gap-0.5">
					<span className="truncate font-medium text-sm">{item.title}</span>
					<span className="truncate text-pd-muted text-xs">
						{m.marquee_inbox_new({ episodes: episodeRangeLabel(item) })}
					</span>
					<span className="text-pd-muted text-xs">{formatRelativeTimeFrom(item.createdAt, now)}</span>
				</span>
				{fresh ? (
					<span className="size-2 shrink-0 rounded-full bg-pd-action" data-testid="inbox-unread">
						<span className="sr-only">{m.marquee_inbox_unread()}</span>
					</span>
				) : null}
			</Link>
		</li>
	);
}

export function MarqueeBell() {
	const locale = getLocale();
	const session = useSession();
	const { data } = useQuery({ ...marqueeInboxQueryOptions(locale), enabled: Boolean(session) });
	const rows = useCrudCollection(marqueeInboxRows);
	const items = useLiveRows(rows, data?.items);
	// Read at once (decision 0333): the dots and the count go as the bell opens.
	const markRead = useCrudMutation(marqueeScheduleMutations.setInboxRead(), {
		invalidate: [marqueeLibraryKeys.inbox(locale)],
		optimistic: (ids) =>
			updateRows(rows, ids, (draft) => {
				draft.read = true;
			}),
	});
	const [open, setOpen] = useState(false);
	// What was unread when the bell opened: dots for those until it closes.
	const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
	const [now, setNow] = useState(() => new Date().toISOString());
	if (!session) return null;
	// The server's count, less what this page has marked read and the server hasn't answered yet.
	const readNow = new Set((items ?? []).filter((item) => item.read).map((item) => item.id));
	const marked = (data?.items ?? []).filter((item) => !item.read && readNow.has(item.id)).length;
	const unread = Math.max(0, (data?.unread ?? 0) - marked);

	const onOpenChange = (next: boolean) => {
		setOpen(next);
		if (!next || !data) return;
		setNow(new Date().toISOString());
		const ids = (items ?? []).filter((item) => !item.read).map((item) => item.id);
		setFresh(new Set(ids));
		if (ids.length > 0) markRead.mutate(ids);
	};

	return (
		<Popover open={open} onOpenChange={onOpenChange}>
			<PopoverTrigger asChild>
				<Button variant="ghost" size="icon" className="relative" data-testid="marquee-bell">
					<BellIcon aria-hidden />
					<span className="sr-only">
						{unread ? m.marquee_inbox_label_unread({ count: formatNumber(unread) }) : m.marquee_inbox_label()}
					</span>
					{unread ? (
						<span
							aria-hidden
							className="absolute end-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-pd-action px-1 font-medium text-[0.625rem] text-pd-on-action tabular-nums"
							data-testid="marquee-bell-count"
						>
							{unread > 9 ? `${formatNumber(9)}+` : formatNumber(unread)}
						</span>
					) : null}
				</Button>
			</PopoverTrigger>
			<PopoverContent align="end" className="w-80 bg-pd-mask p-0 text-pd-ink" data-testid="marquee-inbox">
				<p className="px-4 pt-3 pb-2 font-medium text-sm">{m.marquee_inbox_title()}</p>
				{data && items?.length ? (
					<ul className="max-h-96 overflow-y-auto">
						{items.map((item) => (
							<Item
								key={item.id}
								item={item}
								imageBase={data.imageBase}
								fresh={fresh.has(item.id)}
								now={now}
								onPick={() => setOpen(false)}
							/>
						))}
					</ul>
				) : (
					<p className="px-4 pb-3 text-pd-muted text-sm" data-testid="marquee-inbox-empty">
						{m.marquee_inbox_empty()}
					</p>
				)}
				<div className="border-border border-t px-2 py-2">
					<Button asChild variant="ghost" size="sm" className="w-full justify-start">
						<Link {...marqueeLinks.schedule()} onClick={() => setOpen(false)} data-testid="marquee-inbox-schedule">
							<CalendarDaysIcon aria-hidden />
							{m.marquee_schedule_title()}
						</Link>
					</Button>
				</div>
			</PopoverContent>
		</Popover>
	);
}
