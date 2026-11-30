// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { useCan } from "@/hooks/use-can";
import { useSession } from "@/hooks/use-session";
import { refreshAuth, SESSION_KEY, type Session } from "@/lib/session";

/**
 * The shared session reader (src/hooks/use-session.ts, decision 0318): it names no feature, reads
 * the session by its key, asks for nothing where the root didn't load it, and reads it again
 * through the key's default `queryFn`, which the router registers (src/router.tsx).
 */

const session = (name: string, permissions: Session["permissions"] = []): Session => ({
	user: { id: "u1", email: "sita@example.com", name, role: "user", twoFactorEnabled: false },
	permissions,
});

const setup = (loaded: Session | null | undefined) => {
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	const getSession = vi.fn(async (): Promise<Session | null> => session("Sita (fresh)", ["test-crud:read"]));
	// As getRouter does: the key's reader comes from the auth feature.
	queryClient.setQueryDefaults(SESSION_KEY, { queryFn: getSession });
	if (loaded !== undefined) queryClient.setQueryData(SESSION_KEY, loaded);
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);
	return { queryClient, getSession, wrapper };
};

describe("useSession", () => {
	it("is null and asks for nothing where the root didn't load the session", async () => {
		const { getSession, wrapper } = setup(undefined);
		const { result } = renderHook(() => useSession(), { wrapper });
		expect(result.current).toBeNull();
		await act(async () => {});
		expect(getSession).not.toHaveBeenCalled();
	});

	it("reads the loaded session from the cache without asking the server", async () => {
		const { getSession, wrapper } = setup(session("Sita"));
		const { result } = renderHook(() => useSession(), { wrapper });
		expect(result.current?.user.name).toBe("Sita");
		await act(async () => {});
		expect(getSession).not.toHaveBeenCalled();
	});

	it("reads it again through the key's default queryFn after refreshAuth, and useCan follows", async () => {
		const { queryClient, getSession, wrapper } = setup(session("Sita"));
		const { result } = renderHook(() => ({ session: useSession(), can: useCan("test-crud:read") }), { wrapper });
		expect(result.current.can).toBe(false);
		await act(() => refreshAuth(queryClient));
		await waitFor(() => expect(result.current.session?.user.name).toBe("Sita (fresh)"));
		expect(getSession).toHaveBeenCalledOnce();
		expect(result.current.can).toBe(true);
	});
});
