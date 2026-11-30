import { useQuery } from "@tanstack/react-query";
import { XIcon } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { useCrudCollection, useLiveRows } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { Rail, RailItem, RailSkeleton } from "@/components/data-display/rail";
import { Button } from "@/components/ui/button";
import { useSession } from "@/hooks/use-session";
import { deleteRows } from "@/lib/crud/collection";
import { formatNumber } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import { marqueeLibraryKeys } from "../../keys";
import { BackdropCard, BackdropCardSkeleton } from "../../kit/components/title-card";
import { tmdbImage } from "../../kit/lib/image";
import { marqueeLinks } from "../../links";
import { episodeCode } from "../../title/components/title-hero";
import { marqueeContinueRows } from "../collection";
import { localContinue, readLocalProgress, removeLocalTitle } from "../lib/local";
import { keepsLocalProgress } from "../lib/local-cookie";
import { continueRowsOf, titleKey } from "../lib/rows";
import { marqueeContinueQueryOptions, marqueeLibraryMutations } from "../queries";
import type { ContinueItem } from "../types";

/**
 * Continue watching (PLAN 12.5, decision 0236): the profile's titles in progress or with
 * a next episode, latest first, each with its bar, its action and *Remove*. With a
 * session the loader awaited it; without one it's the browser's own, and a cookie tells
 * the server to keep its space while the browser fills it in, so nothing moves.
 */

const ITEM = "w-64 lg:w-80";

const ctaLabel = (item: ContinueItem) =>
	item.cta.kind === "next"
		? m.marquee_cta_next({ code: episodeCode(item.cta.season, item.cta.episode) })
		: [
				item.cta.season !== null && item.cta.episode !== null ? episodeCode(item.cta.season, item.cta.episode) : null,
				item.cta.left ? m.marquee_cta_resume_left({ minutes: formatNumber(item.cta.left) }) : m.marquee_cta_resume(),
			]
				.filter(Boolean)
				.join(" · ");

function Items({
	items,
	imageBase,
	onRemove,
	grid = false,
}: {
	items: ReadonlyArray<ContinueItem>;
	imageBase: string;
	onRemove: (item: ContinueItem) => void;
	/** The library's tab (decision 0240): the same cards in a grid. */
	grid?: boolean;
}) {
	const cards = items.map((item) => {
		const target =
			item.cta.kind === "next"
				? { season: item.cta.season, episode: item.cta.episode }
				: item.cta.season !== null && item.cta.episode !== null
					? { season: item.cta.season, episode: item.cta.episode }
					: null;
		const body = (
			<>
				<BackdropCard
					title={item.title}
					detail={ctaLabel(item)}
					backdrop={tmdbImage(imageBase, item.backdrop, "backdrop")}
					link={marqueeLinks.watch(item.media, item.id, item.slug, target)}
					progress={item.share}
				/>
				<Button
					variant="ghost"
					size="icon"
					onClick={() => onRemove(item)}
					className="absolute end-1 top-1 size-8 bg-black/60 text-pd-on-picture hover:bg-black/80"
					aria-label={m.marquee_continue_remove({ title: item.title })}
					data-testid="continue-remove"
				>
					<XIcon aria-hidden />
				</Button>
			</>
		);
		const key = `${item.media}:${item.id}`;
		return grid ? (
			<li key={key} className="relative">
				{body}
			</li>
		) : (
			<RailItem key={key} className={`relative ${ITEM}`}>
				{body}
			</RailItem>
		);
	});
	if (grid) {
		return (
			<ul
				className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
				data-testid="continue-grid"
			>
				{cards}
			</ul>
		);
	}
	return (
		<Rail title={m.marquee_continue_watching()} data-testid="continue-rail">
			{cards}
		</Rail>
	);
}

function ServerRail({ grid = false, empty = null }: { grid?: boolean; empty?: ReactNode }) {
	// useQuery: the home's and the library's loaders read it, the home's letting a failure leave the rail out, which useSuspenseQuery would turn into the page's error.
	const { data } = useQuery(marqueeContinueQueryOptions(getLocale()));
	const rows = useCrudCollection(marqueeContinueRows);
	const shown = useLiveRows(rows, data ? continueRowsOf(data) : undefined);
	// *Remove* (decision 0333): the card leaves at once with Undo, and is sent when the window ends.
	const remove = useCrudMutation(marqueeLibraryMutations.removeContinue(), {
		invalidate: [marqueeLibraryKeys.all],
		optimistic: (item) => deleteRows(rows, [titleKey(item)]),
		undo: (item) => m.marquee_continue_removed({ title: item.label }),
	});
	if (!data || !shown?.length) return empty;
	return (
		<Items
			items={shown.map((row) => row.item)}
			imageBase={data.imageBase}
			onRemove={(item) => remove.mutate({ media: item.media, id: item.id, label: item.title })}
			grid={grid}
		/>
	);
}

function LocalRail({ imageBase }: { imageBase: string }) {
	const [items, setItems] = useState<ContinueItem[] | null>(null);
	useEffect(() => setItems(localContinue(readLocalProgress())), []);
	if (items === null) {
		return <RailSkeleton count={4} item={<BackdropCardSkeleton />} itemClassName={ITEM} />;
	}
	if (items.length === 0) return null;
	return (
		<Items
			items={items}
			imageBase={imageBase}
			onRemove={(item) => {
				removeLocalTitle(item.media, item.id);
				setItems(localContinue(readLocalProgress()));
			}}
		/>
	);
}

/** The library's Continue watching tab (decision 0240): the profile's, in a grid, or `empty`. */
export function ContinueGrid({ empty }: { empty: ReactNode }) {
	return <ServerRail grid empty={empty} />;
}

export function ContinueRail({ imageBase }: { imageBase: string }) {
	const session = useSession();
	if (session) return <ServerRail />;
	return keepsLocalProgress() ? <LocalRail imageBase={imageBase} /> : null;
}
