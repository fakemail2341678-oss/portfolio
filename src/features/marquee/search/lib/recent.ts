import { z } from "zod";
import { QUERY_MAX } from "../../search";

/**
 * The search overlay's memory (Task 66, decision 0239), in this browser only and each profile's own
 * (`owner`, "" for a visitor): the last searches, and the titles and people opened lately. Never sent
 * anywhere. Every access is wrapped: storage can be full, off or refused.
 */

const SEARCHES_KEY = "pd_recent_searches";
const VIEWED_KEY = "pd_recent_viewed";
const MAX_SEARCHES = 6;
const MAX_VIEWED = 8;

export type RecentlyViewed = {
	media: "movie" | "tv" | "person";
	id: number;
	/** A title's slug; "" for a person. */
	slug: string;
	name: string;
	/** A poster or a portrait: TMDB's path, with the image base it came with. */
	picture: string | null;
	imageBase: string;
};

const viewedSchema = z.array(
	z.object({
		media: z.enum(["movie", "tv", "person"]),
		id: z.number().int().positive(),
		slug: z.string().max(200),
		name: z.string().max(300),
		picture: z.string().max(200).nullable(),
		imageBase: z.string().max(200),
	}),
);
const searchesSchema = z.array(z.string().max(QUERY_MAX));

function read<T>(key: string, schema: z.ZodType<T>, fallback: T): T {
	try {
		const raw = window.localStorage.getItem(key);
		const parsed = raw === null ? undefined : schema.safeParse(JSON.parse(raw));
		return parsed?.success ? parsed.data : fallback;
	} catch {
		return fallback;
	}
}

function write(key: string, value: unknown) {
	try {
		window.localStorage.setItem(key, JSON.stringify(value));
	} catch {
		// Full, off or refused: the overlay simply forgets.
	}
}

function clear(key: string) {
	try {
		window.localStorage.removeItem(key);
	} catch {
		// As above.
	}
}

const keyOf = (key: string, owner: string) => (owner ? `${key}:${owner}` : key);

export const recentSearches = (owner: string): string[] => read(keyOf(SEARCHES_KEY, owner), searchesSchema, []);

/** The latest first, without repeats (compared without case). */
export function rememberSearch(owner: string, q: string) {
	const query = q.trim().slice(0, QUERY_MAX);
	if (!query) return;
	const others = recentSearches(owner).filter((each) => each.toLocaleLowerCase() !== query.toLocaleLowerCase());
	write(keyOf(SEARCHES_KEY, owner), [query, ...others].slice(0, MAX_SEARCHES));
}

export const clearRecentSearches = (owner: string) => clear(keyOf(SEARCHES_KEY, owner));

export const recentlyViewed = (owner: string): RecentlyViewed[] => read(keyOf(VIEWED_KEY, owner), viewedSchema, []);

export function rememberViewed(owner: string, item: RecentlyViewed) {
	const others = recentlyViewed(owner).filter((each) => each.media !== item.media || each.id !== item.id);
	write(keyOf(VIEWED_KEY, owner), [item, ...others].slice(0, MAX_VIEWED));
}

export const clearRecentlyViewed = (owner: string) => clear(keyOf(VIEWED_KEY, owner));
