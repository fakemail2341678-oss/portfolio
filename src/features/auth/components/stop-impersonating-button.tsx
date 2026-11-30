import { toast } from "sonner";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";
import { localizeHref } from "@/paraglide/runtime";
import { authMutations } from "../queries";

/**
 * Back to the admin's own session (decision 0134). Credentials, so it waits for the server (PLAN
 * 15.6); the session it ends is the one every query was read with, so the whole app is loaded again,
 * on the users page.
 */
export function StopImpersonatingButton() {
	const stop = useCrudMutation(
		{
			...authMutations.stopImpersonating(),
			onSuccess: () => window.location.assign(localizeHref("/admin/users")),
		},
		{ invalidate: [], onFailure: () => toast.error(m.impersonation_stop_failed()) },
	);
	return (
		<Button size="sm" variant="outline" disabled={stop.isPending} onClick={() => stop.mutate()}>
			{m.impersonation_stop()}
		</Button>
	);
}
