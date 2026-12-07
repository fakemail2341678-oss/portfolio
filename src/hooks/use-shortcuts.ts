import {
	type RegisterableHotkey,
	useFormatForDisplay,
	useHotkeyRegistrations,
	useHotkeys,
} from "@tanstack/react-hotkeys";
import { createContext, useContext } from "react";
import { isCharacterShortcut, SHORTCUT_KEYS, type ShortcutAction } from "@/lib/shortcuts";
import { m } from "@/paraglide/messages";

/**
 * The single-key preference (WCAG 2.1.4, decision 0311): `on` is whether shortcuts made of
 * character keys alone (`C`, `/`, `?`, `G H`) answer; `set` changes it (the root's
 * `ShortcutsProvider` keeps it in the `single-keys` cookie). Default on.
 */
export const SingleKeysContext = createContext<{ on: boolean; set: (on: boolean) => void }>({
	on: true,
	set: () => {},
});

/** The single-key preference and its setter, for the switch in every shortcuts dialog. */
export function useSingleKeys() {
	return useContext(SingleKeysContext);
}

/**
 * One keyboard shortcut. `keys` is TanStack Hotkeys' notation: "Mod+K" (⌘ on Apple devices,
 * Ctrl elsewhere), "Shift+?", "N", "Escape", "ArrowLeft", or a sequence `["G", "H"]`.
 * `name` is what the shortcuts dialog calls it: a message, read at render time.
 */
export type Shortcut = {
	keys: RegisterableHotkey;
	name: string;
	run: (event: KeyboardEvent) => void;
	/** `false` keeps the shortcut registered but silent (it leaves the shortcuts dialog too). */
	enabled?: boolean;
	/** `true` leaves the keys to a focused field even with Ctrl/⌘ held (Mod+Backspace deletes a word there). */
	ignoreInputs?: boolean;
};

/** A shortcut as the shortcuts dialog shows it: its name and every key bound to it, as labels. */
export type ShortcutRow = { group: string; name: string; keys: string[] };

/**
 * Registers a component's keyboard shortcuts with TanStack Hotkeys (decision 0299), each with a
 * name and a group so the shortcuts dialog lists what is really bound (`ShortcutsList`):
 *
 *   useShortcuts(m.shortcuts_group_general(), [
 *     { keys: "Mod+K", name: m.command_title(), run: () => setOpen(true) },
 *   ]);
 *   <Kbd>{useShortcutLabel("Mod+K")}</Kbd>
 *
 * A single key or a Shift/Alt combination is skipped while a field or a widget uses the key
 * itself, so "?" or "/" never steal a keystroke; Ctrl/⌘ shortcuts and Escape fire anywhere.
 * With the single-key preference off (`useSingleKeys`), shortcuts of character keys alone
 * leave the keyboard and the dialog. The defaults (a key press another handler already took
 * is left alone) are `ShortcutsProvider`'s. A widget's own keyboard model (arrow keys in a
 * grid, Enter in a field) is not a shortcut: it stays an `onKeyDown` with a `// keys: <reason>`
 * comment. A job the key map names (create, next, save, …) takes its key from `SHORTCUT_KEYS`
 * through `useActionShortcuts`.
 */
export function useShortcuts(
	group: string,
	shortcuts: ReadonlyArray<Shortcut>,
	{ enabled = true }: { enabled?: boolean } = {},
) {
	const singleKeys = useSingleKeys().on;
	useHotkeys(
		shortcuts.map((shortcut) => ({
			hotkey: shortcut.keys,
			callback: (event: KeyboardEvent) => shortcut.run(event),
			options: {
				enabled: enabled && (shortcut.enabled ?? true) && (singleKeys || !isCharacterShortcut(shortcut.keys)),
				meta: { name: shortcut.name, group },
				...(shortcut.ignoreInputs === undefined ? {} : { ignoreInputs: shortcut.ignoreInputs }),
			},
		})),
	);
}

/** What each job of the key map is called in the shortcuts dialog (read at render time). */
const actionName = (action: ShortcutAction): string =>
	({
		palette: m.shortcuts_action_palette,
		search: m.shortcuts_action_search,
		help: m.shortcuts_action_help,
		helpAnywhere: m.shortcuts_action_help,
		home: m.shortcuts_action_home,
		create: m.shortcuts_action_create,
		edit: m.shortcuts_action_edit,
		delete: m.shortcuts_action_delete,
		save: m.shortcuts_action_save,
		submit: m.shortcuts_action_submit,
		close: m.shortcuts_action_close,
		next: m.shortcuts_action_next,
		previous: m.shortcuts_action_previous,
	})[action]();

/** One job's handler, or the handler and a more exact name ("New expense" for create). */
export type ActionHandler = ((event: KeyboardEvent) => void) | { run: (event: KeyboardEvent) => void; name: string };

/**
 * Binds jobs of the key map (decision 0311) with their keys from `SHORTCUT_KEYS`, so the
 * same job has the same key in every shell:
 *
 *   useActionShortcuts({ create: () => navigate({ to: "/admin/test-crud/new" }) });
 *
 * A handler left out (or `undefined`) binds nothing. Two mounted components must not bind
 * one job: the list binds create, next and previous, a form page binds save.
 */
export function useActionShortcuts(
	actions: Partial<Record<ShortcutAction, ActionHandler | undefined>>,
	{ group = m.shortcuts_group_page(), enabled = true }: { group?: string; enabled?: boolean } = {},
) {
	const shortcuts: Shortcut[] = [];
	for (const [action, handler] of Object.entries(actions) as Array<[ShortcutAction, ActionHandler | undefined]>) {
		if (!handler) continue;
		const { run, name } = typeof handler === "function" ? { run: handler, name: actionName(action) } : handler;
		// Delete is Mod+Backspace, which deletes a word in a field: the field keeps it.
		shortcuts.push({ keys: SHORTCUT_KEYS[action], name, run, ...(action === "delete" ? { ignoreInputs: true } : {}) });
	}
	useShortcuts(group, shortcuts, { enabled });
}

/** What a shell offers to the key map: its palette, its search, its dialog, its home. */
export type ShellShortcuts = {
	/** Opens or closes the shell's command palette (Mod+K). */
	palette?: () => void;
	/** Opens or focuses the shell's search (/), when it is not the palette. */
	search?: () => void;
	/** Opens the shortcuts dialog (? and Mod+/). */
	help: () => void;
	/** Goes to the shell's home page (G then H). */
	home: () => void;
	/** The section's own "go to" sequences (G then a letter), beside home. */
	go?: ReadonlyArray<Shortcut>;
};

/**
 * The global half of the key map, called once by every shell (admin, apps, account,
 * Taskline, Marquee, Chaal, Kharcha; decision 0311): the palette, search, the shortcuts
 * dialog, "go to" sequences, and Mod+Enter, which submits the form that holds the focus.
 */
export function useShellShortcuts({ palette, search, help, home, go = [] }: ShellShortcuts) {
	useShortcuts(m.shortcuts_group_general(), [
		...(palette ? [{ keys: SHORTCUT_KEYS.palette, name: actionName("palette"), run: palette }] : []),
		...(search ? [{ keys: SHORTCUT_KEYS.search, name: actionName("search"), run: search }] : []),
		{ keys: SHORTCUT_KEYS.help, name: actionName("help"), run: help },
		{ keys: SHORTCUT_KEYS.helpAnywhere, name: actionName("help"), run: help },
		{ keys: SHORTCUT_KEYS.submit, name: actionName("submit"), run: submitFocusedForm },
	]);
	useShortcuts(m.shortcuts_group_go(), [{ keys: SHORTCUT_KEYS.home, name: actionName("home"), run: home }, ...go]);
}

/** Mod+Enter: submits the form the focus is in, through its submit button's checks (requestSubmit). */
function submitFocusedForm() {
	const form = document.activeElement?.closest("form");
	if (form) form.requestSubmit();
}

/**
 * Formats shortcuts as the user's keyboard shows them: "⌘ K" on Apple devices, "Ctrl K"
 * elsewhere. The server (and hydration) render the "Ctrl" form: put the label in a fixed-width
 * `Kbd` so the swap after hydration never shifts layout.
 */
export function useShortcutFormat(): (keys: RegisterableHotkey) => string {
	const format = useFormatForDisplay();
	return (keys) => format(keys, { separatorToken: " " });
}

/** One shortcut's label, for a `Kbd` beside the control it triggers. */
export function useShortcutLabel(keys: RegisterableHotkey): string {
	return useShortcutFormat()(keys);
}

/**
 * Every shortcut that is registered and enabled right now, in the order it was registered:
 * what the shortcuts dialog lists. Two keys with one name (←/→, or "Mod+K" and "/") make one row.
 */
export function useRegisteredShortcuts(): ShortcutRow[] {
	const registrations = useHotkeyRegistrations();
	const format = useShortcutFormat();
	const rows = new Map<string, ShortcutRow>();
	for (const registration of registrations) {
		const { name, group = "" } = registration.options.meta ?? {};
		if (!name || registration.status === "disabled") continue;
		const id = `${group}\n${name}`;
		const row = rows.get(id) ?? { group, name, keys: [] };
		const label = format(registration.hotkey);
		if (!row.keys.includes(label)) row.keys.push(label);
		rows.set(id, row);
	}
	return [...rows.values()];
}
