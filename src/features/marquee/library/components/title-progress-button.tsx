import { Link, useNavigate } from "@tanstack/react-router";
import { CheckIcon, PlayIcon, RotateCcwIcon } from "lucide-react";
import { useCrudCollection } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { Button } from "@/components/ui/button";
import { useSession } from "@/hooks/use-session";
import { insertRows, updateRows } from "@/lib/crud/collection";
import { formatNumber } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import { marqueeLibraryKeys } from "../../keys";
import { marqueeLinks } from "../../links";
import { episodeCode } from "../../title/components/title-hero";
import { marqueeProgressRows } from "../collection";
import { useWithViewer } from "../hooks/use-viewer-session";
import { readLocalProgress, removeLocalTitle } from "../lib/local";
import { type MarkTarget, markedProgress } from "../lib/marks";
import { continueEntry, isFinished, minutesLeft, progressShare, type SeriesShape } from "../lib/progress";
import { marqueeLibraryMutations } from "../queries";
import type { EpisodeProgress, TitleCta, TitleProgressData } from "../types";

/**
 * A title's progress on its page (PLAN Task 64, decision 0236): the main action
 * (*Resume · 23 min left*, *Next: S2 E6*, *Rewatch*), the bars and the marks. With a
 * session it's the profile's (the loader awaited it); without one, the browser's own,
 * read after the page mounts.
 */

export type TitleRef = { media: "movie" | "tv"; id: number; slug: string };

export const EMPTY: TitleProgressData = { cta: null, share: null, episodes: [] };

/** The browser's entries for one title, through the same rules as the server's. */
export function localProgress(ref: TitleRef, shape: SeriesShape | undefined): TitleProgressData {
	const rows = readLocalProgress()
		.filter((entry) => entry.media === ref.media && entry.id === ref.id)
		.map((entry) => {
			const finished = isFinished(ref.media, entry.watched, entry.duration);
			return {
				season: entry.season ?? null,
				episode: entry.episode ?? null,
				watched: entry.watched,
				duration: entry.duration,
				finished,
				updatedAt: entry.updatedAt,
			};
		});
	if (rows.length === 0) return EMPTY;
	const entry = continueEntry(ref.media, rows, shape);
	const cta: TitleCta | null = !entry
		? null
		: entry.kind === "resume"
			? {
					kind: "resume",
					season: entry.season,
					episode: entry.episode,
					left: minutesLeft(entry.watched, entry.duration),
					share: progressShare({ ...entry, finished: false }),
				}
			: entry.kind === "next"
				? { kind: "next", season: entry.season, episode: entry.episode }
				: entry.kind === "schedule"
					? { kind: "caughtUp", season: entry.season, episode: entry.episode }
					: { kind: "rewatch" };
	const episodes: EpisodeProgress[] = rows.flatMap((row) =>
		row.season === null || row.episode === null
			? []
			: [{ season: row.season, episode: row.episode, share: progressShare(row), finished: row.finished }],
	);
	return { cta, share: ref.media === "movie" && rows[0] ? progressShare(rows[0]) : null, episodes };
}

const code = (season: number | null, episode: number | null) =>
	season !== null && episode !== null ? episodeCode(season, episode) : null;

/** The hero's main action. Rewatch starts our record over, then plays from the start. */
export function PlayAction({ title, progress }: { title: TitleRef; progress: TitleProgressData }) {
	const navigate = useNavigate();
	const session = useSession();
	// Waits (decision 0333): the watch page it opens reads where to start, which this write changes.
	const rewatching = useCrudMutation(marqueeLibraryMutations.rewatch(), { invalidate: [marqueeLibraryKeys.all] });
	const cta = progress.cta;
	const watch = (target?: { season: number; episode: number } | null) =>
		marqueeLinks.watch(title.media, title.id, title.slug, target);
	if (cta?.kind === "rewatch") {
		const rewatch = async () => {
			if (session) await rewatching.mutateAsync({ media: title.media, id: title.id });
			else removeLocalTitle(title.media, title.id);
			await navigate(watch());
		};
		return (
			<Button
				size="lg"
				// The write hook said why it failed.
				onClick={() => void rewatch().catch(() => {})}
				disabled={rewatching.isPending}
				data-testid="title-play"
			>
				<RotateCcwIcon aria-hidden />
				{m.marquee_cta_rewatch()}
			</Button>
		);
	}
	const target =
		cta?.kind === "resume"
			? cta.season !== null && cta.episode !== null
				? { season: cta.season, episode: cta.episode }
				: null
			: cta?.kind === "next"
				? { season: cta.season, episode: cta.episode }
				: null;
	const label =
		cta?.kind === "resume"
			? cta.left
				? m.marquee_cta_resume_left({ minutes: formatNumber(cta.left) })
				: m.marquee_cta_resume()
			: cta?.kind === "next"
				? m.marquee_cta_next({ code: episodeCode(cta.season, cta.episode) })
				: m.marquee_action_play();
	const detail = cta?.kind === "resume" ? code(cta.season, cta.episode) : null;
	return (
		<span className="flex flex-col gap-1">
			<Button asChild size="lg">
				<Link {...watch(target)} data-testid="title-play">
					<PlayIcon aria-hidden />
					{label}
					{detail ? <span className="text-xs opacity-80">{detail}</span> : null}
				</Link>
			</Button>
			{cta?.kind === "caughtUp" ? (
				<span className="text-pd-muted text-xs" data-testid="title-caught-up">
					{m.marquee_cta_caught_up({ code: episodeCode(cta.season, cta.episode) })}
				</span>
			) : null}
		</span>
	);
}

/**
 * *Mark watched* / *unwatched*, for the movie or series, a season or an episode (decision
 * 0333): the ticks and bars change at once (`markedProgress`, which a season or the series
 * needs the series' `shape` for), the title's next action when the server answers. Starts
 * a guest if needed.
 */
export function MarkButton({
	title,
	target,
	watched,
	label,
	size = "sm",
	shape,
}: {
	title: TitleRef;
	target: MarkTarget;
	watched: boolean;
	label?: string;
	size?: "sm" | "lg";
	/** A series' seasons and last aired episode: what marking a season or the series marks. */
	shape?: SeriesShape | undefined;
}) {
	const locale = getLocale();
	const rows = useCrudCollection(marqueeProgressRows(locale, title.media, String(title.id)));
	const { starting: pending, withViewer } = useWithViewer();
	const mark = useCrudMutation(marqueeLibraryMutations.setWatched(), {
		invalidate: [marqueeLibraryKeys.all],
		optimistic: (input) => {
			const next = (progress: TitleProgressData) => markedProgress(progress, input.media, target, input.watched, shape);
			if (rows.has("progress")) {
				updateRows(rows, ["progress"], (draft) => {
					draft.progress = next(draft.progress);
				});
			} else insertRows(rows, [{ id: "progress" as const, progress: next(EMPTY) }]);
		},
	});
	const run = () =>
		withViewer(() => mark.mutate({ media: title.media, id: title.id, ...target, watched: !watched, locale }));
	const text = label ?? (watched ? m.marquee_mark_unwatched() : m.marquee_mark_watched());
	return (
		<Button
			variant="ghost"
			size={size}
			onClick={run}
			disabled={pending}
			aria-pressed={watched}
			data-testid={`mark-${target.scope}`}
		>
			<CheckIcon aria-hidden className={watched ? "text-pd-action" : undefined} />
			{text}
		</Button>
	);
}
