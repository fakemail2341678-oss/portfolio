// @vitest-environment jsdom
import {
	createMemoryHistory,
	createRootRoute,
	createRoute,
	createRouter,
	Outlet,
	RouterProvider,
} from "@tanstack/react-router";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ErrorPage, statusVariantOf } from "@/components/errors/error-page";
import { AppError, type AppErrorCode, type AppErrorReason, maintenanceError } from "@/lib/errors";

/** A page whose beforeLoad throws `code`, rendered through ErrorPage as the router does. */
async function renderError(code: AppErrorCode, reason?: AppErrorReason) {
	const root = createRootRoute({ component: Outlet });
	const page = createRoute({
		getParentRoute: () => root,
		path: "/admin/things",
		beforeLoad: () => {
			throw new AppError(code, code, reason ? { reason, requestId: "req-1" } : {});
		},
		errorComponent: ErrorPage,
	});
	const home = createRoute({ getParentRoute: () => root, path: "/" });
	const login = createRoute({ getParentRoute: () => root, path: "/login" });
	const router = createRouter({
		routeTree: root.addChildren([page, home, login]),
		history: createMemoryHistory({ initialEntries: ["/admin/things?page=2"] }),
	});
	await act(() => router.load());
	render(<RouterProvider router={router} />);
	return screen.findByTestId("error-page");
}

describe("<ErrorPage>", () => {
	it("FORBIDDEN: the access-denied page, with go back instead of retry", async () => {
		const page = await renderError("FORBIDDEN");
		expect(within(page).getByRole("heading").textContent).toBe("Access denied");
		expect(within(page).getByRole("alert").dataset.errorCode).toBe("FORBIDDEN");
		expect(within(page).getByRole("button", { name: "Go back" })).toBeTruthy();
		expect(within(page).queryByRole("button", { name: "Try again" })).toBeNull();
	});

	it("UNAUTHORIZED: a log-in link that returns to this page", async () => {
		const page = await renderError("UNAUTHORIZED");
		const link = within(page).getByRole("link", { name: "Log in" });
		const href = new URL(link.getAttribute("href") ?? "", "http://localhost");
		expect(href.pathname).toBe("/login");
		expect(href.searchParams.get("redirect")).toBe("/admin/things?page=2");
	});

	it("other errors: the generic page with try again", async () => {
		const page = await renderError("INTERNAL");
		expect(within(page).getByRole("heading").textContent).toBe("Something went wrong");
		expect(within(page).getByRole("button", { name: "Try again" })).toBeTruthy();
	});

	it("session ended: its own page, signing in again comes back here", async () => {
		const page = await renderError("UNAUTHORIZED", "session-ended");
		expect(page.dataset.status).toBe("session-ended");
		expect(within(page).getByRole("heading").textContent).toBe("Your session ended");
		const href = new URL(
			within(page).getByRole("link", { name: "Sign in again" }).getAttribute("href") ?? "",
			"http://localhost",
		);
		expect(href.searchParams.get("reason")).toBe("session-ended");
		expect(href.searchParams.get("redirect")).toBe("/admin/things?page=2");
		expect(within(page).getByText("Reference: req-1")).toBeTruthy();
	});

	it("feature turned off: says so and goes back", async () => {
		const page = await renderError("FORBIDDEN", "feature-off");
		expect(within(page).getByRole("heading").textContent).toBe("This is turned off");
		expect(within(page).getByRole("button", { name: "Go back" })).toBeTruthy();
	});

	it("conflict and slow down: their own titles, with try again", async () => {
		for (const [code, title] of [
			["CONFLICT", "This changed while you were here"],
			["RATE_LIMITED", "Slow down a little"],
		] as const) {
			const page = await renderError(code);
			expect(within(page).getByRole("heading").textContent).toBe(title);
			expect(within(page).getByRole("button", { name: "Try again" })).toBeTruthy();
			cleanup();
		}
	});
});

describe("statusVariantOf", () => {
	it("picks the page by reason, then by code", () => {
		expect(statusVariantOf(maintenanceError())).toBe("maintenance");
		expect(statusVariantOf(new AppError("FORBIDDEN", "x", { reason: "feature-off" }))).toBe("feature-off");
		expect(statusVariantOf(new AppError("NOT_FOUND"))).toBe("not-found");
		expect(statusVariantOf(new AppError("TIMEOUT"))).toBe("internal");
	});

	it("an error that is no AppError: offline when the browser is, else something broke", () => {
		expect(statusVariantOf(new TypeError("Failed to fetch"), false)).toBe("offline");
		expect(statusVariantOf(new TypeError("Failed to fetch"), true)).toBe("internal");
		expect(statusVariantOf(maintenanceError(), false)).toBe("maintenance");
	});
});
