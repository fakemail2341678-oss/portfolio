// @vitest-environment jsdom

import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProductSignInPage } from "@/features/auth/components/product-sign-in-page";
import { ProductSignUpPage } from "@/features/auth/components/product-sign-up-page";
import { renderInRouter } from "../../utils/render-in-router";

/** The four products' sign-in and sign-up pages are one each (decision 0313); the product gives words and links. */
describe("ProductSignInPage", () => {
	const page = (google: boolean) => (
		<ProductSignInPage
			title="Sign in to Taskline"
			intro="Pick up where you left off."
			target="/account"
			google={google}
			signUp={{ to: "/register", search: { redirect: "/account" } }}
			signUpLabel="Sign up"
			titleClassName="product-title"
		/>
	);

	it("is the page's <main> with the product's title, the shared form and the ways in", async () => {
		await renderInRouter(page(false), { path: "/login" });
		const main = screen.getByRole("main");
		expect(main).toHaveAttribute("id", "main-content");
		expect(screen.getByRole("heading", { level: 1, name: "Sign in to Taskline" })).toHaveClass("product-title");
		expect(screen.getByText("Pick up where you left off.")).toHaveClass("text-muted-foreground");
		expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
		expect(screen.getByRole("link", { name: /forgot/i })).toHaveAttribute("href", "/forgot-password");
		const code = screen.getByRole("link", { name: /code/i });
		expect(code.getAttribute("href")).toBe(`/sign-in-code?redirect=${encodeURIComponent("/account")}`);
		const signUp = screen.getByRole("link", { name: "Sign up" });
		expect(signUp.getAttribute("href")).toBe(`/register?redirect=${encodeURIComponent("/account")}`);
		expect(screen.queryByRole("button", { name: /google/i })).toBeNull();
	});

	it("offers Google when it is configured", async () => {
		await renderInRouter(page(true), { path: "/login" });
		expect(screen.getByRole("button", { name: /google/i })).toBeInTheDocument();
	});
});

describe("ProductSignUpPage", () => {
	it("is the shared registration, verifying into the product and linking back to its sign-in", async () => {
		await renderInRouter(
			<ProductSignUpPage
				target="/account"
				turnstileSiteKey={null}
				// Core routes: the products' own go with them in a stripped project (PLAN Task 108c).
				signIn={{ to: "/login", search: { redirect: undefined } }}
				signInLabel="Sign in"
			/>,
			{ path: "/register" },
		);
		expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
		expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
		expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
	});
});
