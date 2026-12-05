import { useEffect } from "react";

/**
 * Sets `<html data-hydrated>` once React has hydrated the page. The root's effects run after
 * every effect below them, so by then the shortcuts are registered and the handlers attached.
 * End-to-end tests wait for it before pressing a key (`hydrated` in e2e/support/fixtures.ts,
 * decision 0392): `networkidle` comes before hydration on a slow runner.
 */
export function HydrationMark() {
	useEffect(() => {
		document.documentElement.dataset.hydrated = "";
	}, []);
	return null;
}
