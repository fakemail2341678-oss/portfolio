import type { KeyboardEvent } from "react";

/**
 * Lets Shift+Tab leave a Radix roving-focus group (the kit's tabs, radio group and toggle group:
 * decision 0407). The group itself is a tab stop (`tabIndex` 0) that hands its focus to the active
 * item; on Shift+Tab Radix lowers it to -1 through React state. Firefox moves the focus before
 * that render, onto the group, which sends it back to the item: a keyboard trap. Lowered here,
 * in the keydown, the focus goes past it; Radix's own render puts 0 back when the focus has left.
 * `onKeyDown` is the caller's, still run.
 */
export function leaveRovingGroup<T extends HTMLElement>(onKeyDown?: (event: KeyboardEvent<T>) => void) {
	return (event: KeyboardEvent<T>) => {
		if (event.key === "Tab" && event.shiftKey) event.currentTarget.tabIndex = -1;
		onKeyDown?.(event);
	};
}
