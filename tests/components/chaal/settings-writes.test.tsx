// @vitest-environment jsdom
import { DbProvider } from "@tanstack/react-db";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { chaalKeys } from "@/features/chaal/keys";
import { chaalPreferenceRows } from "@/features/chaal/settings/collection";
import {
	PreferencesContext,
	useChaalPreferences,
	useLivePreferences,
	useSaveChaalPreferences,
} from "@/features/chaal/settings/hooks/use-preferences";
import { type ChaalPreferences, DEFAULT_CHAAL_PREFERENCES } from "@/features/chaal/settings/lib/preferences";
import { writeMarks } from "@/lib/crud/write-marks";
import { AppError } from "@/lib/errors";
import { SESSION_KEY, type Session } from "@/lib/session";
import { createDbClient } from "@/lib/tanstack-db";
import { overwriteGetLocale } from "@/paraglide/runtime";

/**
 * A session's preferences on the write engine (decision 0336): a change shows at once on every
 * board (the frame works the live preferences out once); refused, it goes back with the
 * server's reason; after a lost answer it stays and the same preferences are sent again. The
 * functions modules are replaced: they import server code only Start's compiler strips.
 */
const server = vi.hoisted(() => ({
	setChaalPreferences: vi.fn<(options: { data: { preferences: unknown } }) => Promise<unknown>>(),
}));
vi.mock("@/functions/chaal/preferences", () => ({
	setChaalPreferences: server.setChaalPreferences,
	importChaalPreferences: vi.fn(),
	// Read again after a write: the server's copy, which nothing changed.
	getChaalPreferences: () => Promise.resolve(SAVED),
}));
vi.mock("@/functions/chaal/status", () => ({ getChaalStatus: () => new Promise(() => {}) }));
vi.mock("@/functions/chaal/connection", () => ({}));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn(), dismiss: vi.fn() }) }));

const SESSION: Session = {
	user: { id: "asha", email: "asha@example.com", name: "Asha", role: "user", twoFactorEnabled: false },
	permissions: [],
};
const SAVED: ChaalPreferences = { ...DEFAULT_CHAAL_PREFERENCES, coordinates: true };

/** The frame's half: the live preferences, worked out once and handed down. */
function Frame({ children }: { children: ReactNode }) {
	return <PreferencesContext value={useLivePreferences()}>{children}</PreferencesContext>;
}

/** A board's switch: what every board reads, and a change to it. */
function Coordinates() {
	const { preferences } = useChaalPreferences();
	const save = useSaveChaalPreferences();
	return (
		<button
			type="button"
			aria-pressed={preferences.coordinates}
			onClick={() => save({ coordinates: !preferences.coordinates })}
			data-testid="coordinates"
		>
			Coordinates
		</button>
	);
}

const setup = async () => {
	const queryClient = new QueryClient({
		defaultOptions: {
			queries: { gcTime: Number.POSITIVE_INFINITY, staleTime: Number.POSITIVE_INFINITY, retry: false },
		},
	});
	// The router gives the session's key its read (decision 0318); here it is the signed-in one.
	queryClient.setQueryDefaults(SESSION_KEY, { queryFn: () => SESSION });
	queryClient.setQueryData(SESSION_KEY, SESSION);
	queryClient.setQueryData(chaalKeys.preferences(), SAVED);
	const db = createDbClient(queryClient);
	await db.collection(chaalPreferenceRows).preload();
	render(
		<QueryClientProvider client={queryClient}>
			<DbProvider client={db}>
				<Frame>
					<Coordinates />
				</Frame>
			</DbProvider>
		</QueryClientProvider>,
	);
	return screen.getByTestId("coordinates");
};

const sent = (call = 0) => server.setChaalPreferences.mock.calls[call]?.[0]?.data.preferences;

beforeEach(() => {
	overwriteGetLocale(() => "en");
	server.setChaalPreferences.mockReset();
	vi.mocked(toast.error).mockClear();
});
afterEach(() => writeMarks.setState(() => []));

describe("a preference", () => {
	it("changes at once and, refused, goes back with the server's reason", async () => {
		let refuse: (error: Error) => void = () => {};
		server.setChaalPreferences.mockReturnValue(new Promise((_, reject) => (refuse = reject)));
		const button = await setup();
		expect(button).toHaveAttribute("aria-pressed", "true");
		fireEvent.click(button);
		await waitFor(() => expect(button).toHaveAttribute("aria-pressed", "false"));
		expect(sent()).toEqual({ ...SAVED, coordinates: false });
		act(() => refuse(new AppError("BAD_REQUEST", "Not a preference")));
		await waitFor(() => expect(button).toHaveAttribute("aria-pressed", "true"));
		await waitFor(() => expect(toast.error).toHaveBeenCalled());
	});

	it("stays changed after a lost answer and sends the same preferences again", async () => {
		server.setChaalPreferences
			.mockRejectedValueOnce(new TypeError("fetch failed"))
			.mockReturnValue(new Promise(() => {}));
		const button = await setup();
		fireEvent.click(button);
		await waitFor(() => expect(button).toHaveAttribute("aria-pressed", "false"));
		// The engine's first wait is a second; the switch stays changed meanwhile.
		await waitFor(() => expect(server.setChaalPreferences).toHaveBeenCalledTimes(2), { timeout: 3000 });
		expect(sent(1)).toEqual(sent(0));
		expect(button).toHaveAttribute("aria-pressed", "false");
		expect(toast.error).not.toHaveBeenCalled();
	});
});
