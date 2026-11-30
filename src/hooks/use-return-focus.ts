import { useRef } from "react";

type AutoFocusEvent = Event;

/**
 * Focus goes back where it was when an overlay closes (WCAG 2.4.3, decision 0311). Radix
 * returns it to the overlay's trigger, and an overlay opened by a shortcut or from code has
 * none, so the focus fell to <body> and the next Tab started over at the top of the page.
 * Spread the result on a Radix `Content`; the caller's own handlers still run first.
 *
 *   <DialogPrimitive.Content {...useReturnFocus(props)} …>
 */
export function useReturnFocus({
	onOpenAutoFocus,
	onCloseAutoFocus,
}: {
	onOpenAutoFocus?: (event: AutoFocusEvent) => void;
	onCloseAutoFocus?: (event: AutoFocusEvent) => void;
}) {
	const returnTo = useRef<HTMLElement | null>(null);
	return {
		onOpenAutoFocus: (event: AutoFocusEvent) => {
			const active = document.activeElement;
			returnTo.current = active instanceof HTMLElement && active !== document.body ? active : null;
			onOpenAutoFocus?.(event);
		},
		onCloseAutoFocus: (event: AutoFocusEvent) => {
			onCloseAutoFocus?.(event);
			const to = returnTo.current;
			returnTo.current = null;
			// Without an element to go back to (Safari doesn't focus a clicked button), Radix's default: the trigger.
			if (event.defaultPrevented || !to?.isConnected) return;
			event.preventDefault();
			to.focus();
		},
	};
}
