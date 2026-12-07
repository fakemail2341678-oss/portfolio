import { mutationOptions } from "@tanstack/react-query";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { tasklineLinks } from "@/features/taskline/links";
import { m } from "@/paraglide/messages";
import { ButtonLink } from "../primitives/text-link";
import { TryDemoButton } from "./try-demo-button";

/**
 * A case study's ways into Taskline, for a project whose "App" field says `taskline`:
 * Taskline isn't an /apps app (decision 0208), so it has links of its own. "Try the live app"
 * opens its landing (or, signed in, the visitor's own Home); "Try it with demo data" opens the
 * sandbox's projects, seeded with WEB and its tasks: a new guest, scoped to Taskline (0391), gets it
 * as they start, and someone signed in (a guest started elsewhere has none) starts theirs. Part of
 * the taskline layer (strip-demo removes it with Taskline).
 */
export function TasklineLink() {
	// Waits (a session's workspace): the page it opens is the one the server seeds. A second start returns the first.
	const sandbox = useCrudMutation(
		mutationOptions({
			// On demand: Taskline's functions stay out of the case study's JavaScript (0194).
			mutationFn: async (_: undefined) => (await import("@/functions/taskline/workspaces")).startTasklineSandbox(),
		}),
		{ invalidate: [] },
	);
	return (
		<>
			<ButtonLink {...tasklineLinks.landing()} className="self-start" data-testid="case-try-taskline">
				{m.portfolio_case_try_app()}
			</ButtonLink>
			<TryDemoButton
				to={tasklineLinks.projects("sandbox")}
				scope="taskline"
				prepare={() => sandbox.mutateAsync(undefined)}
				data-testid="case-demo-taskline"
			/>
		</>
	);
}
