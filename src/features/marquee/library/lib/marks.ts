import type { EpisodeProgress, LibraryMedia, TitleProgressData } from "../types";
import { airedEpisodes, type EpisodeKey, episodeNumbers, type SeriesShape } from "./progress";

/**
 * What a title's page shows the moment a mark is pressed (decision 0333), by the server's
 * own rules (`mark` in src/server/marquee/library/service.ts): a watched episode is finished,
 * a season or the series marks its aired episodes (`airedEpisodes`), and unmarking a season
 * clears every one of its episodes. What only the server knows stays its own until it
 * answers (PLAN 15.6, rule 4): a series' next action, which depends on when each episode
 * was watched.
 */

export type MarkTarget =
	| { scope: "title" }
	| { scope: "season"; season: number }
	| { scope: "episode"; season: number; episode: number };

const key = (each: EpisodeKey) => `${each.season}:${each.episode}`;

/** The episodes a mark touches; null when the page can't say (a series' shape unknown). */
function markedEpisodes(target: MarkTarget, watched: boolean, shape: SeriesShape | undefined): EpisodeKey[] | null {
	if (target.scope === "episode") return [{ season: target.season, episode: target.episode }];
	if (!shape) return null;
	if (target.scope === "title") return airedEpisodes(shape);
	if (watched) return airedEpisodes(shape, target.season);
	const season = shape.seasons.find((each) => each.number === target.season);
	return season ? episodeNumbers(season).map((episode) => ({ season: target.season, episode })) : [];
}

/** The progress as it will be after marking `target` watched (or not). */
export function markedProgress(
	progress: TitleProgressData,
	media: LibraryMedia,
	target: MarkTarget,
	watched: boolean,
	shape?: SeriesShape,
): TitleProgressData {
	if (media === "movie") {
		return watched ? { ...progress, share: 1, cta: { kind: "rewatch" } } : { ...progress, share: null, cta: null };
	}
	// Unmarking the series clears it all, whatever the page knows of its shape.
	if (target.scope === "title" && !watched) return { ...progress, cta: null, episodes: [] };
	const keys = markedEpisodes(target, watched, shape);
	if (!keys) return progress;
	const touched = new Set(keys.map(key));
	const kept = progress.episodes.filter((each) => !touched.has(key(each)));
	const marked: EpisodeProgress[] = watched ? keys.map((each) => ({ ...each, share: 1, finished: true })) : [];
	return { ...progress, episodes: [...kept, ...marked] };
}
