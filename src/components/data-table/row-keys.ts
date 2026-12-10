import type { KeyboardEvent } from "react";

const CONTROLS = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';
const ROW_KEYS: Record<string, "next" | "previous" | "first" | "last"> = {
	ArrowDown: "next",
	ArrowUp: "previous",
	Home: "first",
	End: "last",
};

/**
 * keys: the rows' own keyboard model (decision 0310), not a shortcut: from a control in a
 * row, Up and Down move to the same control in the row below or above (rows without one are
 * passed over), Home and End to the first and last row. Fields and menu buttons keep their keys
 * (Down opens a row's "…" menu).
 */
export function moveBetweenRows(event: KeyboardEvent<HTMLElement>) {
	const move = ROW_KEYS[event.key];
	if (!move || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
	const target = event.target as HTMLElement;
	const ownKeys =
		'input:not([type="checkbox"]), textarea, select, [contenteditable="true"], [role="combobox"], [aria-haspopup]';
	if (target.closest(ownKeys)) {
		return;
	}
	const row = target.closest("tr[data-row-id]");
	if (!row) return;
	const column = controlsOf(row).findIndex((control) => control === target || control.contains(target));
	if (column < 0) return;
	const rows = [...event.currentTarget.querySelectorAll("tr[data-row-id]")].filter(
		(candidate) => controlsOf(candidate).length > 0,
	);
	const index = rows.indexOf(row);
	const next = move === "first" ? rows[0] : move === "last" ? rows.at(-1) : rows[index + (move === "next" ? 1 : -1)];
	if (!next || next === row) return;
	const controls = controlsOf(next);
	const to = controls[Math.min(column, controls.length - 1)];
	if (!to) return;
	event.preventDefault();
	to.focus();
}

const controlsOf = (element: Element) => [...element.querySelectorAll<HTMLElement>(CONTROLS)];

/**
 * The list's J and K (the key map's next and previous, decision 0311): moves the focus to the
 * same control in the next or previous row of the tables in `scope` (rows without one are
 * passed over), or into the first or last row when the focus is in none.
 */
export function focusAdjacentRow(scope: ParentNode, move: "next" | "previous") {
	const rows = [...scope.querySelectorAll("tr[data-row-id]")].filter((row) => controlsOf(row).length > 0);
	const active = document.activeElement;
	const row = active?.closest("tr[data-row-id]");
	const index = row ? rows.indexOf(row) : -1;
	const next = index < 0 ? (move === "next" ? rows[0] : rows.at(-1)) : rows[index + (move === "next" ? 1 : -1)];
	if (!next) return;
	const column = row ? controlsOf(row).findIndex((control) => control === active || control.contains(active)) : 0;
	const controls = controlsOf(next);
	controls[Math.min(Math.max(column, 0), controls.length - 1)]?.focus();
}
