// @vitest-environment jsdom
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { SavedViewsMenu } from "@/components/data-table/saved-views";

/** A table's views kept in the browser (src/components/data-table/saved-views.tsx). */

async function renderAt(url: string) {
	const root = createRootRoute({ component: () => <SavedViewsMenu tableId="orders" /> });
	const router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: [url] }) });
	await act(() => router.load());
	render(<RouterProvider router={router} />);
}

describe("SavedViewsMenu, in the browser", () => {
	it("saves a view's filters without the page it was on", async () => {
		localStorage.clear();
		await renderAt("/?status=open&page=3");
		const user = userEvent.setup();
		await user.click(screen.getByTestId("saved-views"));
		await user.type(screen.getByTestId("saved-view-name"), "Open");
		await user.click(screen.getByTestId("saved-view-save"));
		// It opens on the first page, and stays marked on every page of the same filters.
		expect(JSON.parse(localStorage.getItem("views:orders") ?? "[]")).toEqual([
			{ name: "Open", search: "?status=open" },
		]);
	});
});
