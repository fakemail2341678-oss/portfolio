// @vitest-environment jsdom

import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AskForm } from "@/features/portfolio/components/ask/ask-form";
import AskThread from "@/features/portfolio/components/ask/ask-thread";
import { m } from "@/paraglide/messages";

/**
 * "Ask about my work" (decision 0378): the question box and the conversation. TanStack AI's
 * `useChat` is replaced by a stand-in the test sets, so nothing leaves the test.
 */
type Chat = {
	messages: Array<{ id: string; role: "user" | "assistant"; parts: Array<{ type: string; content?: string }> }>;
	isLoading: boolean;
	error: (Error & { status?: number }) | undefined;
};
const chat = vi.hoisted(() => ({
	state: { messages: [], isLoading: false, error: undefined } as unknown as Chat,
	sendMessage: vi.fn(async (_text: string) => {}),
	stop: vi.fn(),
	options: [] as unknown[],
}));
vi.mock("@tanstack/ai-react", () => ({
	fetchServerSentEvents: (url: string) => ({ url }),
	useChat: (options: unknown) => {
		chat.options.push(options);
		return { ...chat.state, sendMessage: chat.sendMessage, stop: chat.stop };
	},
}));

beforeEach(() => {
	chat.state = { messages: [], isLoading: false, error: undefined };
	chat.sendMessage.mockClear();
	chat.stop.mockClear();
	chat.options = [];
});

describe("the question box", () => {
	it("sends the trimmed question on Enter, and nothing when it is blank", async () => {
		const onAsk = vi.fn();
		render(<AskForm busy={false} onAsk={onAsk} />);
		const box = screen.getByLabelText(m.portfolio_ask_label());
		await userEvent.type(box, "   {Enter}");
		expect(onAsk).not.toHaveBeenCalled();
		await userEvent.type(box, "  What did you build?  {Enter}");
		expect(onAsk).toHaveBeenCalledWith("What did you build?");
		expect(box).toHaveValue("");
	});

	it("makes a new line on Shift+Enter and sends with the button", async () => {
		const onAsk = vi.fn();
		render(<AskForm busy={false} onAsk={onAsk} />);
		const box = screen.getByLabelText(m.portfolio_ask_label());
		await userEvent.type(box, "One{Shift>}{Enter}{/Shift}Two");
		expect(onAsk).not.toHaveBeenCalled();
		expect(box).toHaveValue("One\nTwo");
		await userEvent.click(screen.getByRole("button", { name: m.portfolio_ask_submit() }));
		expect(onAsk).toHaveBeenCalledWith("One\nTwo");
	});

	it("sends a suggestion, and starts loading the chat when the visitor shows intent", async () => {
		const onAsk = vi.fn();
		const onIntent = vi.fn();
		render(<AskForm busy={false} onAsk={onAsk} onIntent={onIntent} suggestions={["Your stack?", "Your work?"]} />);
		expect(screen.getByText(m.portfolio_ask_suggestions())).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Your stack?" }));
		expect(onAsk).toHaveBeenCalledWith("Your stack?");
		expect(onIntent).toHaveBeenCalled();
	});

	it("while an answer is written: sends nothing, and offers Stop when it can", async () => {
		const onAsk = vi.fn();
		const { rerender } = render(<AskForm busy onAsk={onAsk} suggestions={["Your stack?"]} />);
		expect(screen.getByRole("button", { name: m.portfolio_ask_asking() })).toBeDisabled();
		expect(screen.getByRole("button", { name: "Your stack?" })).toBeDisabled();
		fireEvent.keyDown(screen.getByLabelText(m.portfolio_ask_label()), { key: "Enter" });
		expect(onAsk).not.toHaveBeenCalled();

		const onStop = vi.fn();
		rerender(<AskForm busy onAsk={onAsk} onStop={onStop} />);
		expect(screen.queryByText(m.portfolio_ask_suggestions())).toBeNull();
		await userEvent.click(screen.getByRole("button", { name: m.portfolio_ask_stop() }));
		expect(onStop).toHaveBeenCalledOnce();
	});
});

describe("the conversation", () => {
	it("asks the first question once, to the ask route, and shows the text of each message", async () => {
		chat.state.messages = [
			{ id: "1", role: "user", parts: [{ type: "text", content: "What did you build?" }] },
			{ id: "2", role: "assistant", parts: [{ type: "thinking" }] },
			{
				id: "3",
				role: "assistant",
				parts: [
					{ type: "text", content: "A portfolio" },
					{ type: "tool-call" },
					{ type: "text", content: " and four apps." },
				],
			},
		];
		const { rerender } = render(<AskThread first="What did you build?" />);
		rerender(<AskThread first="What did you build?" />);
		expect(chat.sendMessage).toHaveBeenCalledOnce();
		expect(chat.sendMessage).toHaveBeenCalledWith("What did you build?");
		expect(chat.options[0]).toMatchObject({ connection: { url: "/api/portfolio/ask" } });

		const log = screen.getByRole("log");
		expect(log.querySelectorAll("li")).toHaveLength(2);
		expect(screen.getByText(m.portfolio_ask_you())).toBeInTheDocument();
		expect(screen.getByText("A portfolio and four apps.")).toBeInTheDocument();
		expect(screen.queryByRole("alert")).toBeNull();

		await userEvent.type(screen.getByLabelText(m.portfolio_ask_label()), "And next?{Enter}");
		expect(chat.sendMessage).toHaveBeenLastCalledWith("And next?");
	});

	it("says why there is no answer: busy, switched off, or failed", () => {
		const cases: Array<[number | undefined, string]> = [
			[429, m.portfolio_ask_error_busy()],
			[404, m.portfolio_ask_error_off()],
			[500, m.portfolio_ask_error_failed()],
			[undefined, m.portfolio_ask_error_failed()],
		];
		for (const [status, text] of cases) {
			const error = Object.assign(new Error("refused"), status === undefined ? {} : { status });
			chat.state = { messages: [], isLoading: false, error };
			const { unmount } = render(<AskThread first="Hi" />);
			expect(screen.getByRole("alert")).toHaveTextContent(text);
			unmount();
		}
	});

	it("stops a long answer", async () => {
		chat.state.isLoading = true;
		render(<AskThread first="Hi" />);
		await act(async () => {
			await userEvent.click(screen.getByRole("button", { name: m.portfolio_ask_stop() }));
		});
		expect(chat.stop).toHaveBeenCalledOnce();
	});
});
