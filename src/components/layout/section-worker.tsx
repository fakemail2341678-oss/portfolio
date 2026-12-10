import { useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { useSession } from "@/hooks/use-session";
import { keepPagesFor, registerWhenIdle } from "@/lib/pwa/browser";
import { sectionWorkerOf } from "@/lib/section-brand";
import { localizeHref } from "@/paraglide/runtime";

/**
 * Registers the service worker of the installable section this page is in (`staticData.worker`
 * on its layout, decision 0470) in this page's language, once the page is idle, and drops the
 * pages it saved for someone other than the person signed in. Production builds only: in dev
 * there is no build for the worker to keep. Renders nothing.
 */
export function SectionWorker() {
	const worker = useRouterState({ select: (state) => sectionWorkerOf(state.matches) });
	const owner = useSession()?.user.id ?? "";
	useEffect(() => {
		if (!import.meta.env.PROD || !worker) return;
		void keepPagesFor(owner);
		return registerWhenIdle(localizeHref(worker));
	}, [worker, owner]);
	return null;
}
