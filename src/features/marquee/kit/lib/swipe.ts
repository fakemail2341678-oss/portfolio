/**
 * The billboard's swipe (decision 0346): a finger or a mouse dragged sideways across the picture
 * moves one slide. A drag counts when it went far enough, or was a quick flick, and went more
 * sideways than up or down (an up-and-down drag is the page scrolling).
 */

/** Pixels a slow drag must cover to move a slide. */
export const SWIPE_DISTANCE = 56;
/** A flick: at least this many pixels, within FLICK_MS. */
const FLICK_DISTANCE = 24;
const FLICK_MS = 250;

/** The slide a drag of `dx` by `dy` pixels over `ms` moves to: +1 the next, -1 the previous, 0 none. */
export function swipeStep(dx: number, dy: number, ms: number): -1 | 0 | 1 {
	const distance = Math.abs(dx);
	if (distance <= Math.abs(dy)) return 0;
	const far = distance >= SWIPE_DISTANCE || (distance >= FLICK_DISTANCE && ms <= FLICK_MS);
	if (!far) return 0;
	// Dragging the picture left brings the next one in from the right.
	return dx < 0 ? 1 : -1;
}

/** How far the picture follows the pointer while it is dragged: a damped share, at most a fifth of the width. */
export function dragOffset(dx: number, width: number): number {
	const limit = width / 5;
	const damped = dx * 0.5;
	return Math.max(-limit, Math.min(limit, damped));
}
