import { type KeyboardEvent, type SubmitEvent, useId, useState } from "react";
import { m } from "@/paraglide/messages";
import { ASK_QUESTION_MAX } from "../../constants";
import { cn } from "../../lib/cn";

const control =
	"hm-focus w-full resize-y border-transparent border-b-2 bg-hm-ground-2 px-4 py-3 text-hm-body transition-colors " +
	"hover:border-hm-muted focus-visible:border-hm-ink";

type AskFormProps = {
	/** An answer is being written: the button stops it (when `onStop` is given) and nothing new is sent. */
	busy: boolean;
	onAsk: (question: string) => void;
	onStop?: (() => void) | undefined;
	/** The visitor shows they may ask (focus, hover): the chat's code starts loading. */
	onIntent?: (() => void) | undefined;
	/** Questions to start from, before the first one. */
	suggestions?: readonly string[] | undefined;
};

/**
 * The question box of "Ask about my work" (decision 0378): one question at a time, Enter
 * sends it (Shift+Enter is a new line), and the suggestions send theirs.
 */
export function AskForm({ busy, onAsk, onStop, onIntent, suggestions = [] }: AskFormProps) {
	const id = useId();
	const [question, setQuestion] = useState("");

	const ask = (text: string) => {
		const trimmed = text.trim();
		if (!trimmed || busy) return;
		onAsk(trimmed);
		setQuestion("");
	};
	const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
		event.preventDefault();
		ask(question);
	};
	const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
		if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
			event.preventDefault();
			ask(question);
		}
	};

	return (
		<form
			method="post"
			onSubmit={onSubmit}
			className="flex flex-col gap-4"
			onFocus={onIntent}
			onPointerEnter={onIntent}
		>
			<label htmlFor={`${id}-question`} className="font-semibold">
				{m.portfolio_ask_label()}
			</label>
			<textarea
				id={`${id}-question`}
				name="question"
				rows={2}
				maxLength={ASK_QUESTION_MAX}
				value={question}
				onChange={(event) => setQuestion(event.target.value)}
				// keys: the question box's own keyboard model, as a chat's: Enter sends, Shift+Enter is a new line.
				onKeyDown={onKeyDown}
				className={control}
			/>
			<div className="flex flex-wrap items-center gap-4">
				{busy && onStop ? (
					<button type="button" onClick={onStop} className="hm-button">
						{m.portfolio_ask_stop()}
					</button>
				) : (
					<button type="submit" disabled={busy} className={cn("hm-button", busy && "opacity-70")}>
						{busy ? m.portfolio_ask_asking() : m.portfolio_ask_submit()}
					</button>
				)}
			</div>
			{suggestions.length > 0 ? (
				<div className="flex flex-col gap-3">
					<p className="text-hm-muted text-hm-small">{m.portfolio_ask_suggestions()}</p>
					<ul className="flex flex-wrap gap-3">
						{suggestions.map((suggestion) => (
							<li key={suggestion}>
								<button
									type="button"
									disabled={busy}
									onClick={() => ask(suggestion)}
									className="hm-focus border border-hm-rule px-3 py-2 text-left text-hm-small transition-colors hover:border-hm-ink"
								>
									{suggestion}
								</button>
							</li>
						))}
					</ul>
				</div>
			) : null}
		</form>
	);
}
