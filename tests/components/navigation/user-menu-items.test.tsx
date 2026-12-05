// @vitest-environment jsdom

import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
	AccountMenuItem,
	AdminMenuItem,
	LanguageMenuItems,
	SignOutMenuItem,
	ThemeMenuItems,
	UserMenuLabel,
} from "@/components/navigation/user-menu-items";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { renderInRouter } from "../../utils/render-in-router";

/** The items every user menu shares (decision 0313), in an open menu at /app/x?tab=1. */
async function openMenu(items: React.ReactNode) {
	const rendered = await renderInRouter(
		<DropdownMenu modal={false}>
			<DropdownMenuTrigger>menu</DropdownMenuTrigger>
			<DropdownMenuContent>{items}</DropdownMenuContent>
		</DropdownMenu>,
		{ path: "/app/x?tab=1" },
	);
	await rendered.user.click(await screen.findByRole("button", { name: "menu" }));
	return rendered;
}

describe("the user menu's items", () => {
	it("names who is signed in, with their email only when there is one", async () => {
		await openMenu(
			<>
				<UserMenuLabel name="Asha" detail="asha@example.com" />
				<UserMenuLabel name="Guest" detail="" />
			</>,
		);
		expect(screen.getByText("Asha")).toBeInTheDocument();
		expect(screen.getByText("asha@example.com")).toBeInTheDocument();
		expect(screen.getByText("Guest").parentElement?.children).toHaveLength(1);
	});

	it("offers a member their account and a guest the sign-up that keeps their data, or the sign-in", async () => {
		const signIn = { to: "/login", search: { redirect: "/app/x?tab=1" } } as const;
		await openMenu(
			<>
				<AccountMenuItem guest={false} account={{ to: "/account" }} signUp={{ to: "/upgrade" }} signIn={signIn} />
				<AccountMenuItem guest account={{ to: "/account" }} signUp={{ to: "/upgrade" }} signIn={signIn} />
			</>,
		);
		expect(screen.getByTestId("nav-account")).toHaveAttribute("href", "/account");
		expect(screen.getByTestId("nav-account")).toHaveTextContent("Account");
		expect(screen.getByTestId("nav-upgrade")).toHaveAttribute("href", "/upgrade");
		expect(screen.getByTestId("nav-upgrade")).toHaveTextContent("Create an account");
		// Only the guest's item offers the sign-in, back to this page.
		expect(screen.getAllByTestId("nav-sign-in")).toHaveLength(1);
		expect(screen.getByTestId("nav-sign-in")).toHaveTextContent("Log in");
		expect(decodeURIComponent(screen.getByTestId("nav-sign-in").getAttribute("href") ?? "")).toBe(
			"/login?redirect=/app/x?tab=1",
		);
	});

	it("links the other language to this page, a full load the server renders", async () => {
		await openMenu(<LanguageMenuItems />);
		const link = screen.getByRole("menuitem", { name: /Nepali|नेपाली/ });
		expect(link.tagName).toBe("A");
		expect(link).toHaveAttribute("hreflang", "ne");
		expect(link.getAttribute("href")).toMatch(/^\/ne\/app\/x\?tab=1$/);
	});

	it("leads to the admin area, sets the theme and signs out", async () => {
		const signOut = vi.fn();
		const { user, preferences } = await openMenu(
			<>
				<AdminMenuItem />
				<ThemeMenuItems />
				<SignOutMenuItem onSignOut={signOut} />
			</>,
		);
		expect(screen.getByRole("menuitem", { name: "Admin" })).toHaveAttribute("href", "/admin");
		expect(screen.getAllByRole("menuitemradio").map((item) => item.textContent)).toEqual(["Light", "Dark", "System"]);
		await user.click(screen.getByRole("menuitemradio", { name: "Dark" }));
		expect(preferences.state.theme).toBe("dark");
		await user.click(await screen.findByRole("button", { name: "menu" }));
		await user.click(screen.getByTestId("sign-out"));
		expect(signOut).toHaveBeenCalledOnce();
	});
});
