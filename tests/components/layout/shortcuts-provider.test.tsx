// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { focusAdjacentRow } from "@/components/data-table";
import { ShortcutsDialog } from "@/components/dialogs/shortcuts-dialog";
import { ShortcutsProvider } from "@/components/layout/shortcuts-provider";
import {
	type Shortcut,
	useActionShortcuts,
	useRegisteredShortcuts,
	useShellShortcuts,
	useShortcutLabel,
	useShortcuts,
} from "@/hooks/use-shortcuts";

/**
 * What the hand-written `useHotkeys` did (its `matchesHotkey` tests, and its rules about
 * fields and handled key presses), now asked of TanStack Hotkeys under the app's defaults
 * (decision 0299).
 */
function Bound({ shortcuts, enabled }: { shortcuts: Shortcut[]; enabled?: boolean }) {
	useShortcuts("General", shortcuts, { enabled });
	return null;
}

function Rows() {
	const rows = useRegisteredShortcuts();
	return (
		<ul>
			{rows.map((row) => (
				<li key={row.name}>{`${row.group}: ${row.name} = ${row.keys.join(" , ")}`}</li>
			))}
		</ul>
	);
}

const press = (init: KeyboardEventInit & { key: string }, target: Element = document.body) =>
	fireEvent.keyDown(target, { bubbles: true, cancelable: true, ...init });

const mount = (shortcuts: Shortcut[], extra?: React.ReactNode) =>
	render(
		<ShortcutsProvider>
			<Bound shortcuts={shortcuts} />
			<input aria-label="field" />
			{extra}
		</ShortcutsProvider>,
	);

describe("useShortcuts", () => {
	it("Mod+K fires with Ctrl, and with nothing else held", () => {
		const run = vi.fn();
		mount([{ keys: "Mod+K", name: "Palette", run }]);
		press({ key: "k", code: "KeyK" });
		press({ key: "k", code: "KeyK", ctrlKey: true, altKey: true });
		press({ key: "K", code: "KeyK", ctrlKey: true, shiftKey: true });
		expect(run).not.toHaveBeenCalled();
		const taken = press({ key: "k", code: "KeyK", ctrlKey: true });
		expect(run).toHaveBeenCalledTimes(1);
		// fireEvent returns false when the default action was prevented.
		expect(taken).toBe(false);
	});

	it("a plain key does not fire with Ctrl held, and Escape matches whatever its case", () => {
		const save = vi.fn();
		const close = vi.fn();
		mount([
			{ keys: "S", name: "Save", run: save },
			{ keys: "Escape", name: "Close", run: close },
		]);
		press({ key: "s", code: "KeyS", ctrlKey: true });
		expect(save).not.toHaveBeenCalled();
		press({ key: "s", code: "KeyS" });
		expect(save).toHaveBeenCalledTimes(1);
		press({ key: "Escape", code: "Escape" });
		expect(close).toHaveBeenCalledTimes(1);
	});

	it("Shift+? is the question mark, which needs Shift to type", () => {
		const run = vi.fn();
		mount([{ keys: "Shift+?", name: "Help", run }]);
		press({ key: "?", code: "Slash", shiftKey: true });
		expect(run).toHaveBeenCalledTimes(1);
	});

	it("a single key is left to a field, a Ctrl shortcut and Escape fire there too", () => {
		const slash = vi.fn();
		const palette = vi.fn();
		const close = vi.fn();
		mount([
			{ keys: "/", name: "Search", run: slash },
			{ keys: "Mod+K", name: "Palette", run: palette },
			{ keys: "Escape", name: "Close", run: close },
		]);
		const field = screen.getByLabelText("field");
		field.focus();
		press({ key: "/", code: "Slash" }, field);
		expect(slash).not.toHaveBeenCalled();
		press({ key: "k", code: "KeyK", ctrlKey: true }, field);
		press({ key: "Escape", code: "Escape" }, field);
		expect(palette).toHaveBeenCalledTimes(1);
		expect(close).toHaveBeenCalledTimes(1);
		field.blur();
		press({ key: "/", code: "Slash" });
		expect(slash).toHaveBeenCalledTimes(1);
	});

	it("a key press a handler inside the page already took is left alone", () => {
		const run = vi.fn();
		mount(
			[{ keys: "Escape", name: "Close", run }],
			// keys: the test's stand-in for a widget that handles Escape itself.
			<button type="button" onKeyDown={(event) => event.preventDefault()}>
				widget
			</button>,
		);
		press({ key: "Escape", code: "Escape" }, screen.getByText("widget"));
		expect(run).not.toHaveBeenCalled();
	});

	it("a disabled shortcut does not fire and leaves the list; one name with two keys is one row", () => {
		const run = vi.fn();
		function Page() {
			const [on, setOn] = useState(false);
			return (
				<ShortcutsProvider>
					<Bound
						shortcuts={[
							{ keys: "ArrowLeft", name: "Previous or next move", run },
							{ keys: "ArrowRight", name: "Previous or next move", run },
							{ keys: "Z", name: "Zen", run, enabled: on },
						]}
					/>
					<Rows />
					<button type="button" onClick={() => setOn(true)}>
						on
					</button>
				</ShortcutsProvider>
			);
		}
		render(<Page />);
		expect(screen.getByText("General: Previous or next move = ← , →")).toBeTruthy();
		expect(screen.queryByText(/Zen/)).toBeNull();
		press({ key: "z", code: "KeyZ" });
		expect(run).not.toHaveBeenCalled();
		act(() => screen.getByText("on").click());
		expect(screen.getByText("General: Zen = Z")).toBeTruthy();
		press({ key: "z", code: "KeyZ" });
		expect(run).toHaveBeenCalledTimes(1);
	});

	it("two components binding one key is a mistake the console reports (the browser review fails on it)", () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		const first = vi.fn();
		const second = vi.fn();
		function Page() {
			const [both, setBoth] = useState(true);
			return (
				<ShortcutsProvider>
					<Bound shortcuts={[{ keys: "Mod+K", name: "Palette", run: first }]} />
					{both ? <Bound shortcuts={[{ keys: "Mod+K", name: "Palette", run: second }]} /> : null}
					<button type="button" onClick={() => setBoth(false)}>
						leave
					</button>
				</ShortcutsProvider>
			);
		}
		render(<Page />);
		expect(warn).toHaveBeenCalled();
		act(() => screen.getByText("leave").click());
		press({ key: "k", code: "KeyK", ctrlKey: true });
		expect(first).toHaveBeenCalledTimes(1);
		expect(second).not.toHaveBeenCalled();
		warn.mockRestore();
	});

	it("labels: Ctrl K on the server and elsewhere, the keys' symbols for the rest", () => {
		function Label({ keys }: { keys: Shortcut["keys"] }) {
			return <kbd>{useShortcutLabel(keys)}</kbd>;
		}
		render(
			<ShortcutsProvider>
				<Label keys="Mod+K" />
				<Label keys="Escape" />
				<Label keys="Shift+?" />
			</ShortcutsProvider>,
		);
		expect(screen.getByText("Ctrl K")).toBeTruthy();
		expect(screen.getByText("Esc")).toBeTruthy();
		expect(screen.getByText("Shift ?")).toBeTruthy();
	});
});

describe("the key map (decision 0311)", () => {
	it("with single keys off, character shortcuts neither fire nor show; Ctrl/⌘ ones still do", () => {
		const create = vi.fn();
		const palette = vi.fn();
		function Page() {
			const [on, setOn] = useState(true);
			return (
				<ShortcutsProvider singleKeys={on} onSingleKeysChange={setOn}>
					<Bound
						shortcuts={[
							{ keys: "C", name: "Create", run: create },
							{ keys: "Mod+K", name: "Palette", run: palette },
						]}
					/>
					<Rows />
					<button type="button" onClick={() => setOn(false)}>
						off
					</button>
				</ShortcutsProvider>
			);
		}
		render(<Page />);
		press({ key: "c", code: "KeyC" });
		expect(create).toHaveBeenCalledTimes(1);
		act(() => screen.getByText("off").click());
		press({ key: "c", code: "KeyC" });
		press({ key: "k", code: "KeyK", ctrlKey: true });
		expect(create).toHaveBeenCalledTimes(1);
		expect(palette).toHaveBeenCalledTimes(1);
		expect(screen.queryByText(/Create/)).toBeNull();
		expect(screen.getByText("General: Palette = Ctrl K")).toBeTruthy();
	});

	it("a job takes its key from the map, and Delete leaves Ctrl+Backspace to a field", () => {
		const create = vi.fn();
		const remove = vi.fn();
		function Page() {
			useActionShortcuts({ create, delete: remove });
			return <input aria-label="field" />;
		}
		render(
			<ShortcutsProvider>
				<Page />
			</ShortcutsProvider>,
		);
		press({ key: "c", code: "KeyC" });
		expect(create).toHaveBeenCalledTimes(1);
		const field = screen.getByLabelText("field");
		field.focus();
		press({ key: "Backspace", code: "Backspace", ctrlKey: true }, field);
		expect(remove).not.toHaveBeenCalled();
		field.blur();
		press({ key: "Backspace", code: "Backspace", ctrlKey: true });
		expect(remove).toHaveBeenCalledTimes(1);
	});

	it("the shell: ? and Ctrl+/ open help, G then H goes home, Ctrl+Enter sends the focused form", () => {
		const help = vi.fn();
		const home = vi.fn();
		const sent = vi.fn((event: React.SubmitEvent<HTMLFormElement>) => event.preventDefault());
		function Shell() {
			useShellShortcuts({ help, home });
			return (
				<form onSubmit={sent}>
					<textarea aria-label="note" />
				</form>
			);
		}
		render(
			<ShortcutsProvider singleKeys={false}>
				<Shell />
			</ShortcutsProvider>,
		);
		// Single keys off: ? and G H wait, Ctrl+/ still opens the dialog.
		press({ key: "?", code: "Slash", shiftKey: true });
		press({ key: "g", code: "KeyG" });
		press({ key: "h", code: "KeyH" });
		expect(help).not.toHaveBeenCalled();
		expect(home).not.toHaveBeenCalled();
		press({ key: "/", code: "Slash", ctrlKey: true });
		expect(help).toHaveBeenCalledTimes(1);
		const note = screen.getByLabelText("note");
		note.focus();
		press({ key: "Enter", code: "Enter", ctrlKey: true }, note);
		expect(sent).toHaveBeenCalledTimes(1);
	});

	it("G then H goes home with single keys on", () => {
		const home = vi.fn();
		function Shell() {
			useShellShortcuts({ help: () => {}, home });
			return null;
		}
		render(
			<ShortcutsProvider>
				<Shell />
			</ShortcutsProvider>,
		);
		press({ key: "g", code: "KeyG" });
		press({ key: "h", code: "KeyH" });
		expect(home).toHaveBeenCalledTimes(1);
	});

	it("the dialog's switch turns single keys off, and closing gives the focus back", async () => {
		function Page() {
			const [open, setOpen] = useState(false);
			useShortcuts("General", [{ keys: "C", name: "Create", run: () => {} }]);
			return (
				<>
					<button type="button" onClick={() => setOpen(true)}>
						opener
					</button>
					<ShortcutsDialog open={open} onOpenChange={setOpen} />
				</>
			);
		}
		function Root() {
			const [on, setOn] = useState(true);
			return (
				<ShortcutsProvider singleKeys={on} onSingleKeysChange={setOn}>
					<Page />
					<span>{on ? "provider on" : "provider off"}</span>
				</ShortcutsProvider>
			);
		}
		render(<Root />);
		const opener = screen.getByText("opener");
		opener.focus();
		act(() => opener.click());
		expect(screen.getByText("Create")).toBeTruthy();
		act(() => screen.getByTestId("single-keys-switch").click());
		expect(screen.getByText("provider off")).toBeTruthy();
		expect(screen.queryByText("Create")).toBeNull();
		await act(async () => {
			press({ key: "Escape", code: "Escape" }, document.activeElement ?? document.body);
		});
		expect(screen.queryByTestId("shortcuts-dialog")).toBeNull();
		// Radix gives the focus back after the dialog unmounts; without a trigger it fell to <body>.
		await waitFor(() => expect(document.activeElement).toBe(opener));
	});

	it("J and K move between rows, into the first or last when the focus is in none", () => {
		render(
			<table>
				<tbody>
					{["a", "b", "c"].map((id) => (
						<tr key={id} data-row-id={id}>
							<td>
								<a href={`#${id}`}>{id}</a>
							</td>
							<td>
								<button type="button">{`menu ${id}`}</button>
							</td>
						</tr>
					))}
				</tbody>
			</table>,
		);
		focusAdjacentRow(document, "next");
		expect(document.activeElement?.textContent).toBe("a");
		screen.getByText("menu a").focus();
		focusAdjacentRow(document, "next");
		expect(document.activeElement?.textContent).toBe("menu b");
		focusAdjacentRow(document, "previous");
		expect(document.activeElement?.textContent).toBe("menu a");
		focusAdjacentRow(document, "previous");
		expect(document.activeElement?.textContent).toBe("menu a");
		(document.activeElement as HTMLElement).blur();
		focusAdjacentRow(document, "previous");
		expect(document.activeElement?.textContent).toBe("c");
	});
});
