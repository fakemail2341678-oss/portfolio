import { fetchServerSentEvents, type UIMessage, useChat } from "@tanstack/ai-react";
import { useEffect, useRef, useState } from "react";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import { AskForm } from "./ask-form";

/** The visible text of a message: its text parts, in order. */
const textOf = (message: UIMessage) => message.parts.map((part) => (part.type === "text" ? part.content : "")).join("");

/** What went wrong, for the visitor: the route's status when it refused, else "no answer". */
const failure = (error: Error) => {
	const status = "status" in error && typeof error.status === "number" ? error.status : undefined;
	if (status === 429) return m.portfolio_ask_error_busy();
	if (status === 404) return m.portfolio_ask_error_off();
	return m.portfolio_ask_error_failed();
};

/**
 * The conversation of "Ask about my work" (decision 0378), loaded once the visitor asks:
 * TanStack AI's `useChat` posts it to /api/portfolio/ask and the answer streams in. The
 * answers are plain text, shown as text (never as HTML). It sends the first question when
 * it mounts, then the form asks the next ones.
 */
export default function AskThread({ first }: { first: string }) {
	const [threadId] = useState(() => crypto.randomUUID());
	const { messages, sendMessage, isLoading, error, stop } = useChat({
		connection: fetchServerSentEvents("/api/portfolio/ask"),
		threadId,
		forwardedProps: { locale: getLocale() },
	});
	const asked = useRef(false);
	useEffect(() => {
		if (asked.current) return;
		asked.current = true;
		void sendMessage(first);
	}, [first, sendMessage]);

	return (
		<div className="flex flex-col gap-8">
			<ol role="log" aria-live="polite" className="flex flex-col gap-6">
				{messages.map((message) => {
					const text = textOf(message);
					if (!text) return null;
					return (
						<li key={message.id} className="flex flex-col gap-1">
							<p className="font-semibold text-hm-muted text-hm-small">
								{message.role === "user" ? m.portfolio_ask_you() : m.portfolio_ask_answer()}
							</p>
							<p className="hm-measure whitespace-pre-line text-hm-body">{text}</p>
						</li>
					);
				})}
			</ol>
			{error ? (
				<p role="alert" className="bg-hm-ground-2 px-4 py-3 font-medium text-hm-accent text-hm-body">
					{failure(error)}
				</p>
			) : null}
			<AskForm busy={isLoading} onAsk={(question) => void sendMessage(question)} onStop={stop} />
		</div>
	);
}
