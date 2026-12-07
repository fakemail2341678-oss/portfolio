import { useEffect } from "react";

/**
 * Sets `<html data-hydrated>` once React has hydrated the root: by then the shortcuts are
 * registered. The route's Suspense boundaries may hydrate after it (selective hydration), so
 * end-to-end tests also wait for the page's controls (`hydrated` in e2e/support/fixtures.ts,
 * decisions 0392 and 0413): `networkidle` comes before hydration on a slow runner.
 */
export function HydrationMark() {
	useEffect(() => {
		document.documentElement.dataset.hydrated = "";
	}, []);
	return null;
}
