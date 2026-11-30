import type { RegisterableHotkey, RegisterableHotkeyChord } from "@tanstack/react-hotkeys";

/**
 * The one key map (decision 0311): every shell binds the same keys for the same jobs, and
 * every kit component that offers one of these actions binds its key from here. A section
 * adds its own keys (a board's arrows, a player's) beside these, never another key for one
 * of these jobs.
 *
 * - `palette`, `search`, `help`, `home` and `submit` are the shell's (`useShellShortcuts`);
 *   `helpAnywhere` reaches the shortcuts dialog with single-key shortcuts turned off.
 * - `create`, `edit`, `delete`, `next` and `previous` are a list's (`CrudListPage`, `NewButton`);
 *   `save` is a form page's (`CrudForm`).
 * - `close` is the overlays' own Escape (Radix), listed in the dialog, never registered.
 */
export const SHORTCUT_KEYS = {
	palette: "Mod+K",
	search: "/",
	help: "Shift+?",
	helpAnywhere: "Mod+/",
	home: ["G", "H"],
	create: "C",
	edit: "E",
	delete: "Mod+Backspace",
	save: "Mod+S",
	submit: "Mod+Enter",
	close: "Escape",
	next: "J",
	previous: "K",
} as const satisfies Record<string, RegisterableHotkey>;

/** A job the key map has a key for. */
export type ShortcutAction = keyof typeof SHORTCUT_KEYS;

const MODIFIER = /^(mod|control|ctrl|meta|cmd|command|alt|option|shift)$/i;
const HOLDS_A_COMMAND_KEY = /^(mod|control|ctrl|meta|cmd|command|alt|option)$/i;

/** One chord is a character key alone: a letter, a digit or a symbol, with at most Shift held. */
function isCharacterChord(chord: RegisterableHotkeyChord): boolean {
	if (typeof chord !== "string") {
		if (chord.mod || chord.ctrl || chord.meta || chord.alt) return false;
		const key = chord.key ?? chord.code ?? "";
		return key.length === 1 || /^(Key|Digit)[A-Z0-9]$/.test(key);
	}
	// "+" itself is a key: "Shift++" splits into "Shift", "", "" and ends in "+".
	const parts = chord.endsWith("++") ? [...chord.slice(0, -2).split("+"), "+"] : chord.split("+");
	const key = parts.at(-1) ?? "";
	const modifiers = parts.slice(0, -1);
	if (modifiers.some((part) => HOLDS_A_COMMAND_KEY.test(part) || !MODIFIER.test(part))) return false;
	return key.length === 1 || /^\[(Key|Digit)[A-Z0-9]\]$/.test(key);
}

/**
 * Whether a shortcut is made of character keys alone (WCAG 2.1.4, "Character Key
 * Shortcuts"): `C`, `/`, `Shift+?` or the sequence `G H`. Those are what the single-key
 * preference turns off; `Mod+K`, Escape, the arrows and the function keys stay.
 */
export function isCharacterShortcut(keys: RegisterableHotkey): boolean {
	if (Array.isArray(keys)) return (keys as ReadonlyArray<RegisterableHotkeyChord>).some(isCharacterChord);
	return isCharacterChord(keys as RegisterableHotkeyChord);
}
