import { type AnyRouter, useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router";
import type { SearchPatch } from "./search-link";

/** Per router: for each history entry it pushed (its key), the path of the page it was opened from. */
const origins = new WeakMap<AnyRouter, Map<string, string>>();

/**
 * Remembers where each entry the router pushes was opened from, so a dialog that is a URL
 * state closes by going back only when the entry before it is the page beneath it
 * (`useCloseOverlay`). Called once for the browser's router (src/router.tsx). A replace
 * makes no new entry to go back over, so only pushes count.
 */
export function rememberOverlayOrigins(router: AnyRouter): void {
	if (origins.has(router)) return;
	const opened = new Map<string, string>();
	origins.set(router, opened);
	// The last entry shown. The history's own state has the entry's key and index (a masked
	// location's doesn't); the router's location has the real path beneath a mask.
	let last: { index: number; pathname: string } | undefined;
	router.subscribe("onResolved", () => {
		const { __TSR_key: key, __TSR_index: index } = router.history.location.state;
		const { pathname } = router.state.location;
		if (typeof index !== "number") return;
		// A push is the next index; Back, Forward and a replace aren't new entries.
		if (key && last && index === last.index + 1 && !opened.has(key)) opened.set(key, last.pathname);
		last = { index, pathname };
	});
}

/**
 * Closes a dialog that is a URL state of the page beneath it (a masked route such
 * as the admin edit dialog or the public quick view, Taskline's task sheet).
 *
 * Opened from that page, it pushed a history entry, so closing goes back: the page
 * beneath is restored exactly (filters, scroll) and Back after closing doesn't reopen
 * the dialog. Opened any other way (a link from another page, the palette, a pasted
 * address), going back would leave the page, so the dialog's param is removed instead.
 * Unsaved-changes guards still apply: blockers see the back navigation.
 */
export function useCloseOverlay(remove: SearchPatch) {
	const router = useRouter();
	const canGoBack = useCanGoBack();
	const navigate = useNavigate();
	return () => {
		const opened = origins.get(router);
		const key = router.history.location.state.__TSR_key ?? "";
		// A router that doesn't remember (a test's) goes back whenever it can, as before.
		const fromBeneath = opened ? opened.get(key) === router.state.location.pathname : true;
		if (canGoBack && fromBeneath) router.history.back();
		else void navigate({ to: ".", search: (prev: SearchPatch) => ({ ...prev, ...remove }), replace: true });
	};
}
