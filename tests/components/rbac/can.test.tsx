// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	createMemoryHistory,
	createRootRouteWithContext,
	createRoute,
	createRouter,
	Outlet,
	RouterProvider,
} from "@tanstack/react-router";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event"; // @marquee
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AdminSidebar } from "@/features/admin/components/admin-sidebar";
import { sessionQueryOptions } from "@/features/auth/queries";
import type { Permission } from "@/features/rbac/lib/permissions";
import { TEST_CRUD_SCOPES } from "@/features/test-crud/schema";
import { Can, useCan, useCanAny, useOwnAccess } from "@/hooks/use-can";
import type { Session } from "@/lib/session";
import { createPreferencesStore, DEFAULT_PREFERENCES } from "@/lib/stores/preferences";
import type { RouterContext } from "@/router";

/** Renders `ui` for a signed-in user holding `permissions` (null: signed out). */
async function renderAs(permissions: Permission[] | null, ui: ReactNode) {
	const queryClient = new QueryClient();
	const session: Session | null =
		permissions === null
			? null
			: { user: { id: "u1", email: "u@example.com", name: "U", role: "user", twoFactorEnabled: false }, permissions };
	queryClient.setQueryData(sessionQueryOptions().queryKey, session);
	const root = createRootRouteWithContext<Pick<RouterContext, "preferences">>()({ component: Outlet });
	const page = createRoute({ getParentRoute: () => root, path: "/admin", component: () => <>{ui}</> });
	const router = createRouter({
		routeTree: root.addChildren([page]),
		history: createMemoryHistory({ initialEntries: ["/admin"] }),
		context: { preferences: createPreferencesStore(DEFAULT_PREFERENCES) },
	});
	await act(() => router.load());
	render(
		<QueryClientProvider client={queryClient}>
			<RouterProvider router={router} />
		</QueryClientProvider>,
	);
}

function Probe() {
	return <output>{useCan("test-crud:read", "test-crud:delete") ? "can" : "cannot"}</output>;
}

describe("<Can> and useCan", () => {
	it("render only for users holding every listed permission", async () => {
		await renderAs(
			["test-crud:read"],
			<>
				<Can permission="test-crud:read">
					<button type="button">Read</button>
				</Can>
				<Can permission="users:ban" fallback={<span>No ban</span>}>
					<button type="button">Ban</button>
				</Can>
				<Probe />
			</>,
		);
		expect(screen.getByRole("button", { name: "Read" })).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Ban" })).toBeNull();
		expect(screen.getByText("No ban")).toBeInTheDocument();
		expect(screen.getByRole("status")).toHaveTextContent("cannot");
	});

	it("signed out: nothing is allowed", async () => {
		await renderAs(null, <Probe />);
		expect(screen.getByRole("status")).toHaveTextContent("cannot");
	});
});

describe("useCanAny and useOwnAccess (the own-records scope, decision 0444)", () => {
	function ScopeProbe() {
		const any = useCanAny(TEST_CRUD_SCOPES.edit.all, TEST_CRUD_SCOPES.edit.own);
		const own = useOwnAccess(TEST_CRUD_SCOPES);
		return <output>{`${any} ${own.canEdit} ${own.canDelete} ${useCanAny()}`}</output>;
	}

	it("either permission of a scope offers it; naming none offers nothing", async () => {
		await renderAs(["test-crud:update-own"], <ScopeProbe />);
		expect(screen.getByRole("status")).toHaveTextContent("true true false false");
	});

	it("the whole permission counts for the user's own records too", async () => {
		await renderAs(["test-crud:update", "test-crud:delete"], <ScopeProbe />);
		expect(screen.getByRole("status")).toHaveTextContent("true true true false");
	});

	it("neither: not offered", async () => {
		await renderAs(["test-crud:read"], <ScopeProbe />);
		expect(screen.getByRole("status")).toHaveTextContent("false false false false");
	});
});

describe("<AdminSidebar>", () => {
	const SidebarInProvider = () => (
		<SidebarProvider>
			<AdminSidebar />
		</SidebarProvider>
	);
	// Every link but the brand (to the dashboard too) at the top.
	const links = () =>
		within(screen.getByRole("navigation"))
			.getAllByRole("link")
			.slice(1)
			.map((link) => link.getAttribute("href"));

	it("an editor sees the dashboard, Test CRUD and their own appearance settings only", async () => {
		await renderAs(["test-crud:read", "test-crud:create"], <SidebarInProvider />);
		expect(links()).toEqual(["/admin", "/admin/test-crud", "/admin/settings/appearance"]);
	});

	it("users:read and roles:read add Users and Roles; Permissions is a tab of Roles, left to the palette", async () => {
		await renderAs(["users:read", "roles:read"], <SidebarInProvider />);
		expect(links()).toEqual(["/admin", "/admin/users", "/admin/roles", "/admin/settings/appearance"]);
	});

	// marquee:start
	it("a product is one entry, its other sections closed beneath it until opened (decision 0320)", async () => {
		await renderAs(["marquee:read", "marquee:configure"], <SidebarInProvider />);
		const nav = within(screen.getByRole("navigation"));
		expect(nav.getByText("Products")).toBeInTheDocument();
		expect(links()).toEqual(["/admin", "/admin/marquee", "/admin/settings/appearance"]);
		const toggle = nav.getByRole("button", { name: "Marquee: more pages" });
		expect(toggle).toHaveAttribute("aria-expanded", "false");
		await userEvent.click(toggle);
		expect(toggle).toHaveAttribute("aria-expanded", "true");
		expect(links()).toEqual([
			"/admin",
			"/admin/marquee",
			"/admin/marquee/billboard",
			"/admin/marquee/collections",
			"/admin/marquee/layout",
			"/admin/marquee/sources",
			"/admin/marquee/titles",
			"/admin/marquee/reports",
			"/admin/marquee/settings",
			"/admin/marquee/player-lab",
			"/admin/settings/appearance",
		]);
	});
	// marquee:end
});
