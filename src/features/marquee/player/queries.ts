import { mutationOptions } from "@tanstack/react-query";
import { reportMarqueeProblem } from "@/functions/marquee/watch";

type DataOf<F extends (input: { data: never }) => unknown> = Parameters<F>[0]["data"];

/**
 * The watch page's one write of its own (decision 0333): *Report a problem*, which waits for
 * the server (it leaves the app for the admin's queue, PLAN 15.6). A playback's measurements
 * and progress are paced reports (./lib/report.ts, decision 0332), not the write hook's.
 */
export const marqueePlayerMutations = {
	report: () =>
		mutationOptions({ mutationFn: (data: DataOf<typeof reportMarqueeProblem>) => reportMarqueeProblem({ data }) }),
};
