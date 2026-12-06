// @vitest-environment jsdom
import { screen } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { CommandPalette, PreferenceCommands } from "@/components/navigation/command-palette";
import { CommandGroup, CommandItem } from "@/components/ui/command";
import { m } from "@/paraglide/messages";
import { renderInRouter } from "../../utils/render-in-router";
import { announced, inLocale, LOCALES, listen } from "../../utils/screen-reader";

/**
 * What a screen reader says in the command palette (G44): the dialog and the search box by name,
 * the item the arrows choose, and "nothing matches" through a status region (decision 0411).
 */
function Harness() {
	const [open, setOpen] = useState(false);
	return (
		<>
			<button type="button" onClick={() => setOpen(true)}>
				Open
			</button>
			<CommandPalette open={open} onOpenChange={setOpen}>
				<CommandGroup heading="Pages">
					<CommandItem value="home">Home</CommandItem>
					<CommandItem value="about">About</CommandItem>
				</CommandGroup>
				<PreferenceCommands run={(action) => action()} />
			</CommandPalette>
		</>
	);
}

describe.each(LOCALES)("the command palette, read aloud (%s)", (locale) => {
	beforeEach(() => inLocale(locale));

	it("names the dialog and its search box, and says the chosen item and when nothing matches", async () => {
		const { user } = await renderInRouter(<Harness />);
		const reader = await listen();
		await user.click(screen.getByRole("button", { name: "Open" }));
		await screen.findByRole("dialog");

		const opened = await reader.said();
		expect(opened).toContain(`dialog, ${m.command_title()}, ${m.command_description()}`);
		expect(opened.at(-1)?.startsWith(`combobox, ${m.command_title()}, `)).toBe(true);

		// The arrows choose an item; the search box points to it and the list marks it.
		await user.keyboard("{ArrowDown}");
		const read = await reader.readAll();
		expect(read).toContainEqual(expect.stringMatching(/^combobox, .*, active descendant About, /));
		expect(read).toContain("option, Home, not selected, not disabled, position 1, set size 2");
		expect(read).toContain("option, About, selected, not disabled, position 2, set size 2");
		expect(read).toContain(`group, ${m.command_group_preferences()}`);

		// Nothing matching is said aloud, once; the visible line is not read twice.
		await user.keyboard("zzzz");
		expect(announced(await reader.said())).toEqual([m.command_empty()]);
		const empty = await reader.readAll();
		expect(empty.filter((phrase) => phrase === m.command_empty())).toHaveLength(1);

		// Clearing the search takes it back.
		await user.keyboard("{Backspace>4/}");
		expect(screen.getByTestId("command-nothing-found")).toBeEmptyDOMElement();
	});
});
