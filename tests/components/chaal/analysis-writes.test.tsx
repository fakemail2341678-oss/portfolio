// @vitest-environment jsdom
import { DbProvider } from "@tanstack/react-db";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { chaalAnalysisRows } from "@/features/chaal/analysis/collection";
import { MyAnalyses } from "@/features/chaal/analysis/components/my-analyses-list";
import type { ChaalAnalysisSummary } from "@/features/chaal/analysis/schema";
import { chaalKeys } from "@/features/chaal/keys";
import { writeMarks } from "@/lib/crud/write-marks";
import { AppError } from "@/lib/errors";
import { createDbClient } from "@/lib/tanstack-db";
import { overwriteGetLocale } from "@/paraglide/runtime";

/**
 * "My analyses"' delete on the write engine (decision 0336): the row leaves at once and the
 * delete waits for its Undo window; refused, the row comes back with the server's reason;
 * after a lost answer it stays gone and the same delete is sent again. The functions modules
 * are replaced: they import server code only Start's compiler strips.
 */
const server = vi.hoisted(() => ({
	deleteChaalAnalysis: vi.fn<(options: { data: { id: string } }) => Promise<void>>(),
}));
vi.mock("@/functions/chaal/analyses", () => ({
	deleteChaalAnalysis: server.deleteChaalAnalysis,
	updateChaalAnalysis: vi.fn(),
	getChaalAnalysis: vi.fn(),
	// The list read again after a write answers as the server would, nothing having changed.
	listChaalAnalyses: () => Promise.resolve(ANALYSES),
}));
vi.mock("@/functions/chaal/analysis", () => ({}));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn(), dismiss: vi.fn() }) }));

const ANALYSES: ChaalAnalysisSummary[] = [
	{
		id: "0196a000-0000-7000-8000-000000000001",
		title: "Ruy Lopez",
		moves: 6,
		white: null,
		black: null,
		updatedAt: "2026-11-20T10:00:00.000Z",
	},
	{
		id: "0196a000-0000-7000-8000-000000000002",
		title: "Caro-Kann",
		moves: 4,
		white: null,
		black: null,
		updatedAt: "2026-11-19T10:00:00.000Z",
	},
];
const [RUY] = ANALYSES;

const titles = () => screen.queryAllByTestId("chaal-analysis-open").map((row) => row.textContent);

const setup = async () => {
	const queryClient = new QueryClient({
		defaultOptions: {
			queries: { gcTime: Number.POSITIVE_INFINITY, staleTime: Number.POSITIVE_INFINITY, retry: false },
		},
	});
	queryClient.setQueryData(chaalKeys.analyses(), ANALYSES);
	const db = createDbClient(queryClient);
	await db.collection(chaalAnalysisRows).preload();
	const onDeleted = vi.fn();
	render(
		<QueryClientProvider client={queryClient}>
			<DbProvider client={db}>
				<MyAnalyses
					open
					onOpenChange={() => {}}
					signedIn
					currentId={RUY?.id ?? null}
					onOpen={() => {}}
					onDeleted={onDeleted}
				/>
			</DbProvider>
		</QueryClientProvider>,
	);
	return { onDeleted };
};

/** Ends the Undo window now, as leaving the page does. */
const endUndoWindow = () => act(() => void window.dispatchEvent(new Event("pagehide")));

beforeEach(() => {
	overwriteGetLocale(() => "en");
	server.deleteChaalAnalysis.mockReset();
	vi.mocked(toast.error).mockClear();
});
afterEach(() => writeMarks.setState(() => []));

describe("deleting an analysis", () => {
	it("leaves at once, waits for its Undo window and, refused, comes back with the server's reason", async () => {
		let refuse: (error: Error) => void = () => {};
		server.deleteChaalAnalysis.mockReturnValue(new Promise((_, reject) => (refuse = reject)));
		const { onDeleted } = await setup();
		expect(titles()).toHaveLength(2);
		fireEvent.click(screen.getByRole("button", { name: "Delete Ruy Lopez" }));
		await waitFor(() => expect(titles()).toHaveLength(1));
		expect(server.deleteChaalAnalysis).not.toHaveBeenCalled();
		endUndoWindow();
		await waitFor(() => expect(server.deleteChaalAnalysis).toHaveBeenCalledWith({ data: { id: RUY?.id } }));
		act(() => refuse(new AppError("FORBIDDEN", "Not yours")));
		await waitFor(() => expect(titles()).toHaveLength(2));
		await waitFor(() => expect(toast.error).toHaveBeenCalled());
		expect(onDeleted).not.toHaveBeenCalled();
	});

	it("stays gone after a lost answer and sends the same delete again", async () => {
		server.deleteChaalAnalysis.mockRejectedValueOnce(new TypeError("fetch failed")).mockResolvedValue(undefined);
		const { onDeleted } = await setup();
		fireEvent.click(screen.getByRole("button", { name: "Delete Ruy Lopez" }));
		await waitFor(() => expect(titles()).toHaveLength(1));
		endUndoWindow();
		// The engine's first wait is a second; the row stays gone meanwhile.
		await waitFor(() => expect(server.deleteChaalAnalysis).toHaveBeenCalledTimes(2), { timeout: 3000 });
		expect(server.deleteChaalAnalysis.mock.calls[1]?.[0]).toEqual(server.deleteChaalAnalysis.mock.calls[0]?.[0]);
		expect(toast.error).not.toHaveBeenCalled();
		// The board it was open on forgets it once the server has it.
		await waitFor(() => expect(onDeleted).toHaveBeenCalledWith(RUY?.id));
	});
});
