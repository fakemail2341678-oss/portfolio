import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useSession } from "@/hooks/use-session";
import { marqueeViewerQueryOptions } from "../../library/queries";
import { type RecentlyViewed, rememberViewed } from "../lib/recent";

/**
 * Whose memory the overlay keeps: the active profile's (its id), a visitor's (""), or nobody's yet
 * (null: a session whose profile isn't known). A kids' profile never sees what another searched or
 * opened, nor does the next person to sign in here.
 */
export function useMemoryOwner(): string | null {
	const session = useSession();
	const { data: viewer } = useQuery({ ...marqueeViewerQueryOptions(), enabled: Boolean(session) });
	if (!session) return "";
	return viewer?.profile.id ?? null;
}

/** Remembers the page's title or person for the overlay once it's shown (Task 66). */
export function useRememberViewed({ media, id, slug, name, picture, imageBase }: RecentlyViewed) {
	const owner = useMemoryOwner();
	useEffect(() => {
		if (owner !== null) rememberViewed(owner, { media, id, slug, name, picture, imageBase });
	}, [owner, media, id, slug, name, picture, imageBase]);
}
