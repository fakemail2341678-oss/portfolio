import { toast } from "sonner";
import { activateWaiting, declineInstall, type InstallPrompt } from "@/lib/pwa/browser";
import { m } from "@/paraglide/messages";

/**
 * The two toasts of an installable section's worker (decision 0471), loaded by SectionWorker only
 * when one is due, so sonner stays out of every page's entry chunk. Each stays until it is
 * answered: one id each, so a second event replaces the toast instead of stacking another.
 */

/** "A new version is ready": Reload lets the waiting worker take over, then reloads the page. */
export function showUpdateReady(worker: ServiceWorker): void {
	toast(m.pwa_update_ready(), {
		id: "pwa-update",
		description: m.pwa_update_ready_description(),
		duration: Number.POSITIVE_INFINITY,
		action: { label: m.pwa_update_reload(), onClick: () => activateWaiting(worker) },
	});
}

/** "Install this app": Install opens the browser's prompt; Not now keeps the offer away on this device. */
export function showInstallOffer(prompt: InstallPrompt, scope: string): void {
	toast(m.pwa_install_offer(), {
		id: "pwa-install",
		description: m.pwa_install_offer_description(),
		duration: Number.POSITIVE_INFINITY,
		action: {
			label: m.pwa_install(),
			onClick: () => {
				prompt
					.prompt()
					.then(() => prompt.userChoice)
					.then(({ outcome }) => {
						if (outcome === "dismissed") declineInstall(scope);
					})
					.catch(() => undefined);
			},
		},
		cancel: { label: m.pwa_install_not_now(), onClick: () => declineInstall(scope) },
	});
}
