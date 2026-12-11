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
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { sessionQueryOptions } from "@/features/auth/queries";
import type { QuickAddContext } from "@/features/taskline/lib/quick-add";
import { TasklineShell } from "@/features/taskline/shell/components/taskline-shell";
import type { FoundTask, NavProject, TasklineNav } from "@/features/taskline/types";
import type { Session } from "@/lib/session";
import { createPreferencesStore, DEFAULT_PREFERENCES } from "@/lib/stores/preferences";
import type { RouterContext } from "@/router";
import {
	sampleGuestNav,
	sampleTasklineGuest,
	sampleTasklineMember,
	sampleTasklineNav,
} from "../../../.storybook/mocks/taskline";

/**
 * Taskline's shell (decision 0208): its sidebar navigation, the workspace switcher
 * (only with both the team and a sandbox), the guest banner and the palette. The
 * shell takes its navigation as data, so nothing here calls the server.
 */
/** The palette's task search, answered by each test. */
const found = vi.hoisted(() => ({ tasks: [] as FoundTask[] }));
vi.mock("@/functions/taskline/find", async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	listTasklineFindResults: async () => found.tasks,
}));
/** What New task reads a quick-add line against (decision 0479). */
const quickAdd = vi.hoisted(
	(): QuickAddContext => ({
		members: [{ id: "m-asha", name: "Asha Rai" }],
		labels: [{ id: "l-bug", name: "Bug", color: "red", projectId: null }],
		today: "2026-12-10",
		ai: false,
	}),
);
vi.mock("@/functions/taskline/tasks", () => ({ getTasklineQuickAdd: async () => quickAdd }));
// Server functions this test never calls: in jsdom their services would load src/server/env.ts, which refuses a window.
vi.mock("@/functions/taskline/collab", () => ({}));
vi.mock("@/functions/taskline/inbox", () => ({}));
vi.mock("@/functions/taskline/sprints", () => ({}));
vi.mock("@/functions/taskline/time", () => ({}));
vi.mock("@/functions/taskline/timeline", () => ({}));
vi.mock("@/functions/taskline/reports", () => ({}));

const foundTask = (ref: string, title: string): FoundTask => ({
	id: ref,
	ref,
	title,
	type: "task",
	priority: 0,
	status: { name: "To do", category: "unstarted", color: "blue" },
	project: sampleTasklineNav.projects[1] as NavProject,
	excerpt: "",
	closed: false,
});

/** The palette's items as shown, the one Enter runs marked with a star. */
const paletteItems = (dialog: HTMLElement) =>
	Array.from(dialog.querySelectorAll("[cmdk-item]")).map(
		(item) => `${item.textContent ?? ""}${item.getAttribute("data-selected") === "true" ? " *" : ""}`,
	);

async function renderShell(nav: TasklineNav, session: Session, path = "/app/taskline/team/projects") {
	const page = () => (
		<TasklineShell nav={nav}>
			<main>page</main>
		</TasklineShell>
	);
	const rootRoute = createRootRouteWithContext<Pick<RouterContext, "preferences">>()({ component: Outlet });
	const routeTree = rootRoute.addChildren([
		createRoute({ getParentRoute: () => rootRoute, path: "/app/taskline/$ws/projects", component: page }),
		createRoute({ getParentRoute: () => rootRoute, path: "/app/taskline/$ws/t/$ref", component: page }),
		createRoute({ getParentRoute: () => rootRoute, path: "$", component: page }),
	]);
	const router = createRouter({
		routeTree,
		history: createMemoryHistory({ initialEntries: [path] }),
		context: { preferences: createPreferencesStore(DEFAULT_PREFERENCES) },
	});
	await act(() => router.load());
	const queryClient = new QueryClient();
	queryClient.setQueryData(sessionQueryOptions().queryKey, session);
	render(
		<QueryClientProvider client={queryClient}>
			<RouterProvider router={router} />
		</QueryClientProvider>,
	);
	await screen.findByText("page");
	return router;
}

describe("Taskline's shell", () => {
	it("links Home and the current workspace's projects, and lists starred and recent projects", async () => {
		await renderShell(sampleTasklineNav, sampleTasklineMember);
		const sidebar = screen.getByTestId("taskline-sidebar");
		expect(within(sidebar).getByRole("link", { name: "Home" })).toHaveAttribute("href", "/app/taskline/home");
		const projects = within(sidebar).getByRole("link", { name: "Projects" });
		expect(projects).toHaveAttribute("href", "/app/taskline/team/projects");
		expect(projects).toHaveAttribute("data-active", "true");
		const starred = screen.getByTestId("nav-starred");
		expect(within(starred).getByRole("link", { name: /Website relaunch/ })).toHaveAttribute(
			"href",
			"/app/taskline/team/p/WEB",
		);
		// The two WEB projects are told apart: the sandbox's carries the sandbox's name.
		const recent = within(screen.getByTestId("nav-recent")).getAllByRole("link");
		expect(recent.map((link) => link.getAttribute("href"))).toEqual([
			"/app/taskline/team/p/APP",
			"/app/taskline/team/p/WEB",
			"/app/taskline/sandbox/p/WEB",
		]);
		expect(recent[2]).toHaveTextContent("Your sandbox");
		// Nothing of the other sections' chrome.
		expect(screen.queryByTestId("app-switcher")).toBeNull();
		expect(screen.queryByTestId("admin-sidebar")).toBeNull();
	});

	it("shows the workspace switcher only to someone with both the team and a sandbox", async () => {
		await renderShell(sampleTasklineNav, sampleTasklineMember);
		const switcher = screen.getByTestId("workspace-switcher");
		expect(switcher).toHaveTextContent("Himal Studio");
		act(() => {
			fireEvent.pointerDown(switcher, { button: 0, ctrlKey: false, pointerType: "mouse" });
		});
		const menu = await screen.findByRole("menu");
		expect(within(menu).getByRole("menuitem", { name: /Sandbox/ })).toHaveAttribute(
			"href",
			"/app/taskline/sandbox/projects",
		);
	});

	it("has no switcher and shows the guest banner for a guest", async () => {
		await renderShell(sampleGuestNav, sampleTasklineGuest, "/app/taskline/sandbox/projects");
		expect(screen.queryByTestId("workspace-switcher")).toBeNull();
		const banner = screen.getByTestId("guest-banner");
		expect(banner).toHaveTextContent("deleted after 7 days");
		expect(within(banner).getByRole("link", { name: "Sign up to keep it" })).toHaveAttribute(
			"href",
			expect.stringMatching(/^\/app\/taskline\/sign-up\?redirect=/),
		);
	});

	it("shows no guest banner to an account", async () => {
		await renderShell(sampleTasklineNav, sampleTasklineMember);
		expect(screen.queryByTestId("guest-banner")).toBeNull();
	});

	it("opens the palette with Ctrl K, listing every project and a new project per workspace", async () => {
		await renderShell(sampleTasklineNav, sampleTasklineMember);
		act(() => {
			fireEvent.keyDown(document, { key: "k", ctrlKey: true });
		});
		const dialog = await screen.findByRole("dialog", { name: "Command palette" });
		expect(within(dialog).getByText("Operations")).toBeInTheDocument();
		expect(within(dialog).getByText("New project in Himal Studio")).toBeInTheDocument();
		expect(within(dialog).getByText("New project in Sandbox")).toBeInTheDocument();
	});

	it("opens New task with C, in the project of the task on screen, the title focused (Task 113)", async () => {
		await renderShell(sampleTasklineNav, sampleTasklineMember, "/app/taskline/team/t/OPS-7");
		act(() => {
			fireEvent.keyDown(document, { key: "c" });
		});
		// The dialog loads lazily: a cold import can take more than the default second.
		const dialog = await screen.findByTestId("new-task-dialog", {}, { timeout: 5000 });
		await waitFor(() => expect(within(dialog).getByRole("textbox", { name: "Title" })).toHaveFocus());
		expect(within(dialog).getByRole("combobox", { name: "Project" })).toHaveTextContent("Operations");
	});

	it("shows what a quick-add line sets before the task is created, and the words it couldn't place (decision 0479)", async () => {
		const user = userEvent.setup();
		await renderShell(sampleTasklineNav, sampleTasklineMember, "/app/taskline/team/t/OPS-7");
		act(() => {
			fireEvent.keyDown(document, { key: "c" });
		});
		const dialog = await screen.findByTestId("new-task-dialog", {}, { timeout: 5000 });
		const title = within(dialog).getByRole("textbox", { name: "Title" });
		await waitFor(() => expect(title).toHaveFocus());
		await user.type(title, "Fix login @asha #bug #nope due fri p1");
		const panel = await within(dialog).findByTestId("quick-add-panel");
		await waitFor(() => expect(within(panel).getByTestId("quick-add-assignee")).toHaveTextContent("Asha Rai"));
		expect(panel).toHaveTextContent("Bug");
		expect(panel).toHaveTextContent("Dec 11, 2026");
		expect(panel).toHaveTextContent("Urgent");
		expect(within(panel).getByTestId("quick-add-unmatched")).toHaveTextContent("#nope");
		// No Gemini key: no AI reading is offered.
		expect(within(panel).queryByRole("button", { name: "Read with AI" })).toBeNull();
	});

	it("selects the first task found when the answer arrives; an exact reference is the only answer (Task 113)", async () => {
		const user = userEvent.setup();
		await renderShell(sampleTasklineNav, sampleTasklineMember);
		act(() => {
			fireEvent.keyDown(document, { key: "k", ctrlKey: true });
		});
		const dialog = await screen.findByRole("dialog", { name: "Command palette" });
		found.tasks = [foundTask("OPS-2", "Turn on backups"), foundTask("OPS-5", "Back up the database")];
		await user.type(within(dialog).getByTestId("command-input"), "backup");
		await waitFor(() => expect(within(dialog).getByTestId("palette-search-all")).toBeInTheDocument());
		expect(paletteItems(dialog).filter((item) => item.endsWith(" *"))).toEqual([expect.stringContaining("OPS-2")]);

		found.tasks = [foundTask("OPS-7", "Rotate the keys")];
		await user.clear(within(dialog).getByTestId("command-input"));
		await user.type(within(dialog).getByTestId("command-input"), "ops-7");
		await waitFor(() => expect(paletteItems(dialog)).toEqual([expect.stringMatching(/OPS-7.* *$/)]));
		expect(within(dialog).queryByTestId("palette-search-all")).toBeNull();
	});

	it("opens the shortcuts with ?", async () => {
		await renderShell(sampleTasklineNav, sampleTasklineMember);
		act(() => {
			fireEvent.keyDown(document, { key: "?", shiftKey: true });
		});
		expect(await screen.findByTestId("shortcuts-dialog")).toHaveTextContent("Open the command palette");
	});
});
