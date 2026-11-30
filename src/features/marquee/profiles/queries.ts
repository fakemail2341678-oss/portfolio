import { mutationOptions } from "@tanstack/react-query";
import {
	createMarqueeProfile,
	deleteMarqueeProfile,
	setMarqueeActiveProfile,
	setMarqueeDigest,
	setMarqueeProfilePin,
	updateMarqueeProfile,
} from "@/functions/marquee/profiles";
import { deletedAlready } from "@/lib/crud/write-endings";

type DataOf<F extends (input: { data: never }) => unknown> = Parameters<F>[0]["data"];

/**
 * The profiles page's writes, run by the write engine (useCrudMutation, decision 0333). A
 * new profile brings the browser's id, so a create sent again finds its row; an edit sets
 * fields; a delete whose profile is gone has done its job. The PIN and switching are
 * credentials and wait (PLAN 15.6), as does the digest, which nothing else on the page shows.
 */
export const marqueeProfilesMutations = {
	create: () =>
		mutationOptions({ mutationFn: (data: DataOf<typeof createMarqueeProfile>) => createMarqueeProfile({ data }) }),
	update: () =>
		mutationOptions({ mutationFn: (data: DataOf<typeof updateMarqueeProfile>) => updateMarqueeProfile({ data }) }),
	/** `name` is what its Undo toast names, never sent. */
	delete: () =>
		mutationOptions({
			mutationFn: ({ id }: { id: string; name: string }) =>
				deleteMarqueeProfile({ data: { id } }).catch(deletedAlready),
		}),
	setPin: () =>
		mutationOptions({ mutationFn: (data: DataOf<typeof setMarqueeProfilePin>) => setMarqueeProfilePin({ data }) }),
	/** Watching as another profile (a locked one with its PIN). */
	open: () =>
		mutationOptions({
			mutationFn: (data: DataOf<typeof setMarqueeActiveProfile>) => setMarqueeActiveProfile({ data }),
		}),
	setDigest: () =>
		mutationOptions({ mutationFn: (data: DataOf<typeof setMarqueeDigest>) => setMarqueeDigest({ data }) }),
};
