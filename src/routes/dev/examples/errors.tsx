import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { z } from "zod";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { StatusPage } from "@/components/errors/status-page";
import { Button } from "@/components/ui/button";
import { Demo, ExamplePage } from "@/features/dev/examples/components/example-page";
import { exampleMutations } from "@/features/dev/examples/queries";
import { EXAMPLE_ERROR_CASES } from "@/features/dev/examples/schema";
import { staticCrumb } from "@/lib/breadcrumbs";
import { privateHead } from "@/lib/seo";
import { setErrorStatus } from "@/lib/start/http-status";
import { m } from "@/paraglide/messages";

/**
 * Error and not-found handling:
 * - a loader that throws notFound() renders the localized 404 page (status 404 on SSR);
 * - a loader whose server function fails renders the route's errorComponent (the
 *   app's ErrorPage, by AppError code) with the matching HTTP status
 *   (setErrorStatus); unexpected errors become INTERNAL and their details stay in
 *   the server log;
 * - an action's failure is caught where it happens and shown as a toast.
 * Each case is one status page (src/components/errors/status-page.tsx, decision 0308).
 * Expected errors (below 500) aren't logged in the browser (src/client.tsx).
 */
/** Every status page: the server's failures, and offline, which only the browser can be. */
const PAGE_CASES = [...EXAMPLE_ERROR_CASES, "offline"] as const;
type PageCase = (typeof PAGE_CASES)[number];

export const Route = createFileRoute("/dev/examples/errors")({
	validateSearch: z.object({ case: z.enum(PAGE_CASES).optional().catch(undefined) }),
	loaderDeps: ({ search }) => ({ case: search.case }),
	loader: async ({ deps }) => {
		// Offline is the browser's own: the page shows its status page as a preview.
		if (deps.case === undefined || deps.case === "offline") return;
		if (deps.case === "not-found") throw notFound();
		// On demand: the server functions stay out of every page's JavaScript (0194).
		const { getExampleFailure } = await import("@/functions/examples");
		try {
			await getExampleFailure({ data: { case: deps.case } });
		} catch (error) {
			await setErrorStatus(error);
			throw error;
		}
	},
	staticData: { breadcrumb: staticCrumb(m.examples_errors_title) },
	head: () => privateHead(m.examples_errors_title()),
	component: ErrorsExample,
});

const CASE_LABELS: Record<PageCase, () => string> = {
	unauthorized: m.examples_errors_unauthorized,
	"session-ended": m.examples_errors_session_ended,
	forbidden: m.examples_errors_forbidden,
	"not-found": m.examples_errors_not_found,
	conflict: m.examples_errors_conflict,
	"rate-limited": m.examples_errors_rate_limited,
	crash: m.examples_errors_crash,
	maintenance: m.examples_errors_maintenance,
	"feature-off": m.examples_errors_feature_off,
	offline: m.examples_errors_offline,
};

function ErrorsExample() {
	const search = Route.useSearch();
	// Asks for what the caller may not do: the refusal is the point, shown by the write hook's toast.
	const action = useCrudMutation(exampleMutations.failForbidden(), { invalidate: [] });
	return (
		<ExamplePage slug="errors">
			{search.case === "offline" ? <StatusPage variant="offline" /> : null}
			<Demo title={m.examples_errors_page()} note={m.examples_errors_page_note()}>
				<ul className="flex flex-col gap-2 text-sm">
					{PAGE_CASES.map((errorCase) => (
						<li key={errorCase}>
							<Link
								from={Route.fullPath}
								search={{ case: errorCase }}
								className="underline underline-offset-4"
								data-testid={`error-${errorCase}`}
							>
								{CASE_LABELS[errorCase]()}
							</Link>
						</li>
					))}
				</ul>
			</Demo>
			<Demo title={m.examples_errors_action()} note={m.examples_errors_action_note()}>
				<div>
					<Button variant="outline" onClick={() => action.mutate()} disabled={action.isPending}>
						{m.examples_errors_try()}
					</Button>
				</div>
			</Demo>
		</ExamplePage>
	);
}
