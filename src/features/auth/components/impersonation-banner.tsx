import { EyeIcon } from "lucide-react";
import { lazy, Suspense, useId } from "react";
import { Button } from "@/components/ui/button";
import { useSession } from "@/hooks/use-session";
import { m } from "@/paraglide/messages";

/**
 * The button's write goes through the write hook, which brings the write engine and sonner: loaded
 * only for an impersonated session, since this banner is part of every page's entry chunk.
 */
const StopImpersonatingButton = lazy(() =>
	import("./stop-impersonating-button").then((module) => ({ default: module.StopImpersonatingButton })),
);

/**
 * Shown on every page of an impersonated session (decisions.md 0134): whose view
 * this is, and one click back to the admin's own session. Rendered on the server
 * from the session, so it never shifts the layout.
 */
export function ImpersonationBanner() {
	const labelId = useId();
	const session = useSession();
	if (!session?.impersonatedBy) return null;
	return (
		<aside
			aria-labelledby={labelId}
			className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 bg-amber-200 px-4 py-2 text-amber-950 text-sm dark:bg-amber-900 dark:text-amber-50"
			data-testid="impersonation-banner"
		>
			<p id={labelId} className="flex items-center gap-2">
				<EyeIcon className="size-4 shrink-0" aria-hidden />
				{m.impersonation_banner({ name: session.user.name, email: session.user.email })}
			</p>
			{/* The same button, disabled, until its code is in: nothing moves when it arrives. */}
			<Suspense
				fallback={
					<Button size="sm" variant="outline" disabled>
						{m.impersonation_stop()}
					</Button>
				}
			>
				<StopImpersonatingButton />
			</Suspense>
		</aside>
	);
}
