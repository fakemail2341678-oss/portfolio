/**
 * Whether to keep motion to a minimum: the reader's own choice on the account page
 * (<html data-motion="reduce">, decision 0477) or the device's reduced-motion setting.
 * For scripts that move things (a slideshow's clock, smooth scrolling, a parallax);
 * CSS reads the same two through app.css and the `motion-reduce`/`motion-safe` variants.
 * Browser only: call it in an effect or an event handler.
 */
export const prefersReducedMotion = () =>
	document.documentElement.dataset.motion === "reduce" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
