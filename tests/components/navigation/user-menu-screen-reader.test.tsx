// @vitest-environment jsdom
import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import {
	AccountMenuItem,
	SignOutMenuItem,
	ThemeMenuItems,
	UserMenuLabel,
} from "@/components/navigation/user-menu-items";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { m } from "@/paraglide/messages";
import { renderInRouter } from "../../utils/render-in-router";
import { inLocale, LOCALES, listen } from "../../utils/screen-reader";

/**
 * What a screen reader says in a menu (G44), with the items every user menu shares (decision 0313):
 * the trigger and its popup, the menu named by its trigger, the items with their place, the theme
 * as a named group of radio items, and the focus back on the trigger when it closes.
 */
const MENU = (
	<DropdownMenu>
		<DropdownMenuTrigger>Asha</DropdownMenuTrigger>
		<DropdownMenuContent>
			<UserMenuLabel name="Asha" detail="asha@example.com" />
			<AccountMenuItem
				guest={false}
				account={{ to: "/account" }}
				signUp={{ to: "/upgrade" }}
				signIn={{ to: "/login" }}
			/>
			<ThemeMenuItems />
			<SignOutMenuItem onSignOut={() => {}} />
		</DropdownMenuContent>
	</DropdownMenu>
);

describe.each(LOCALES)("the user menu, read aloud (%s)", (locale) => {
	beforeEach(() => inLocale(locale));

	it("names the menu and its items, the theme group, and gives the focus back", async () => {
		const { user, preferences } = await renderInRouter(MENU);
		const reader = await listen();
		screen.getByRole("button", { name: "Asha" }).focus();
		expect(await reader.said()).toContain("button, Asha, not expanded, has popup menu");

		await user.keyboard("{Enter}");
		await screen.findByRole("menu");
		// The menu and its first item, in the order the focus events arrive (either way round).
		const opened = await reader.said();
		expect(opened).toHaveLength(2);
		expect(opened).toEqual(
			expect.arrayContaining([
				"menu, Asha, orientated vertically",
				`menuitem, ${m.nav_account()}, position 1, set size 2`,
			]),
		);

		// The arrows reach the theme: a radio item says whether it is the chosen one.
		await user.keyboard("{ArrowDown}");
		expect(await reader.said()).toEqual([`menuitemradio, ${m.theme_light()}, not checked, position 1, set size 3`]);

		const read = await reader.readAll();
		expect(read).toEqual(
			expect.arrayContaining([
				"asha@example.com",
				`group, ${m.theme_label()}`,
				`menuitemradio, ${m.theme_system()}, checked, position 3, set size 3`,
				`menuitem, ${m.nav_logout()}, position 2, set size 2`,
			]),
		);
		expect(read).not.toContain("group");

		// Choosing an item closes the menu and the reader is back on the trigger.
		await user.keyboard("{Enter}");
		expect(preferences.state.theme).toBe("light");
		await waitFor(async () => expect(await reader.said()).toContain("button, Asha, not expanded, has popup menu"));
	});
});
