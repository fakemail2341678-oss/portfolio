// @vitest-environment jsdom

import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CommandPalette, PreferenceCommands, ShortcutsCommand } from "@/components/navigation/command-palette";
import { CommandGroup, CommandItem } from "@/components/ui/command";
import { renderInRouter } from "../../utils/render-in-router";

// cmdk measures and scrolls its items; jsdom has neither.
globalThis.ResizeObserver ??= class {
	observe() {}
	unobserve() {}
	disconnect() {}
};
Element.prototype.scrollIntoView ??= () => {};

/** What every palette shares (decision 0313): the dialog, the shortcuts item and the preferences. */
describe("the command palette", () => {
	it("is a dialog with the search box, the palette's groups and the shared preferences", async () => {
		const onOpenChange = vi.fn();
		const calls: string[] = [];
		const run = (action: () => void) => {
			calls.push("closed");
			action();
		};
		const signOut = vi.fn();
		const openShortcuts = vi.fn();
		const { user, preferences } = await renderInRouter(
			<CommandPalette open onOpenChange={onOpenChange} placeholder="Find a page">
				<CommandGroup heading="Pages">
					<CommandItem value="home">Home</CommandItem>
					<ShortcutsCommand run={run} onOpenShortcuts={openShortcuts} />
				</CommandGroup>
				<PreferenceCommands run={run} onSignOut={signOut}>
					<CommandItem value="sign-in">Sign in</CommandItem>
				</PreferenceCommands>
			</CommandPalette>,
		);
		const dialog = await screen.findByRole("dialog");
		expect(within(dialog).getByTestId("command-input")).toHaveAttribute("placeholder", "Find a page");
		expect(within(dialog).getByText("Home")).toBeInTheDocument();
		const preferencesGroup = within(dialog).getByRole("group", { name: "Preferences" });
		const items = within(preferencesGroup)
			.getAllByRole("option")
			.map((item) => item.textContent);
		expect(items).toHaveLength(6);
		expect(items.slice(3)).toEqual(["Switch to नेपाली", "Log out", "Sign in"]);

		await user.click(within(dialog).getByRole("option", { name: "Keyboard shortcuts" }));
		expect(openShortcuts).toHaveBeenCalledOnce();
		await user.click(within(preferencesGroup).getAllByRole("option")[1] as HTMLElement);
		expect(preferences.state.theme).toBe("dark");
		await user.click(within(preferencesGroup).getByRole("option", { name: "Log out" }));
		expect(signOut).toHaveBeenCalledOnce();
		expect(calls).toEqual(["closed", "closed", "closed"]);
	});

	it("offers no sign-out to a visitor", async () => {
		await renderInRouter(
			<CommandPalette open onOpenChange={() => {}}>
				<PreferenceCommands run={(action) => action()} />
			</CommandPalette>,
		);
		const dialog = await screen.findByRole("dialog");
		expect(within(dialog).getByTestId("command-input")).toHaveAttribute("placeholder", "Type a page or an action…");
		expect(within(dialog).queryByRole("option", { name: "Log out" })).toBeNull();
	});
});
