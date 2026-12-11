import { useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { useSession } from "@/hooks/use-session";
import { keepSavedFor, onInstallPrompt, registerWhenIdle, workerScope } from "@/lib/pwa/browser";
import { sectionWorkerOf } from "@/lib/section-brand";
import { localizeHref } from "@/paraglide/runtime";

const prompts = () => import("./worker-prompts");

/**
 * Registers the service worker of the installable section this page is in (`staticData.worker`
 * on its layout, decision 0470) in this page's language, once the page is idle, and drops the
 * pages it saved for someone other than the person signed in. Offers a reload when a new build's
 * worker waits, and the section's install when the browser allows it (decision 0471). Production
 * builds only: in dev there is no build for the worker to keep. Renders nothing.
 */
export function SectionWorker() {
	const worker = useRouterState({ select: (state) => sectionWorkerOf(state.matches) });
	const owner = useSession()?.user.id ?? "";
	useEffect(() => {
		if (!import.meta.env.PROD || !worker) return;
		void keepSavedFor(owner);
		const localized = localizeHref(worker);
		const scope = workerScope(localized);
		const stopRegistering = registerWhenIdle(localized, (waiting) => {
			void prompts().then(({ showUpdateReady }) => showUpdateReady(waiting));
		});
		const stopOffering = onInstallPrompt(scope, (prompt) => {
			void prompts().then(({ showInstallOffer }) => showInstallOffer(prompt, scope));
		});
		return () => {
			stopRegistering();
			stopOffering();
		};
	}, [worker, owner]);
	return null;
}
