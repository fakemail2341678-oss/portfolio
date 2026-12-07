import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	createMemoryHistory,
	createRootRouteWithContext,
	createRoute,
	createRouter,
	Outlet,
	RouterProvider,
} from "@tanstack/react-router";
import { act, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { ConfirmProvider } from "@/components/dialogs/confirm";
import { sessionQueryOptions } from "@/features/auth/queries";
import type { Session } from "@/lib/session";
import { createPreferencesStore, DEFAULT_PREFERENCES } from "@/lib/stores/preferences";
import type { RouterContext } from "@/router";

/**
 * Renders `ui` as the page at `path` of a memory router whose context carries a preferences
 * store, inside a query client (holding `session` when given) and the confirm dialog's
 * provider: what a kit component with links, the theme or `useConfirm` needs in jsdom.
 * Every other path renders the same page, so a link can be followed.
 */
export async function renderInRouter(
	ui: ReactNode,
	{ path = "/", session }: { path?: string; session?: Session } = {},
) {
	const preferences = createPreferencesStore({ ...DEFAULT_PREFERENCES });
	const rootRoute = createRootRouteWithContext<Pick<RouterContext, "preferences">>()({ component: Outlet });
	const page = () => <>{ui}</>;
	const routeTree = rootRoute.addChildren([
		createRoute({ getParentRoute: () => rootRoute, path: "/", component: page }),
		createRoute({ getParentRoute: () => rootRoute, path: "$", component: page }),
	]);
	const router = createRouter({
		routeTree,
		history: createMemoryHistory({ initialEntries: [path] }),
		context: { preferences },
	});
	await act(() => router.load());
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	if (session) queryClient.setQueryData(sessionQueryOptions().queryKey, session);
	render(
		<QueryClientProvider client={queryClient}>
			<ConfirmProvider>
				<RouterProvider router={router} />
			</ConfirmProvider>
		</QueryClientProvider>,
	);
	return { preferences, router, queryClient, user: userEvent.setup() };
}
