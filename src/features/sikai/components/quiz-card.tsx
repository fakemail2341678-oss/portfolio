import { Link } from "@tanstack/react-router";
import { CheckIcon, XIcon } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { LineTokens, tokenLines } from "@/features/learn/components/code-card";
import { Inline, LessonBlocks } from "@/features/learn/components/lesson-section";
import type { LearnQuizBlock } from "@/features/learn/schema";
import { useReturnTo } from "@/hooks/use-return-to";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import { useQuizAnswers } from "../hooks/use-quiz-answers";
import type { SikaiAnswer } from "../schema";
import { StartGuestButton } from "./sikai-account-menu";

type ChoiceQuiz = Extract<LearnQuizBlock, { ask: "choice" }>;
type LineQuiz = Extract<LearnQuizBlock, { ask: "line" }>;

/** What the options share: the radio group's name, what is picked, and the answer once shown. */
type OptionsProps = {
	name: string;
	picked: number | null;
	onPick: (option: number) => void;
	shown: SikaiAnswer | undefined;
};

/** How an option shows once answered: the right one, the learner's wrong one, or neither. */
type Mark = "right" | "wrong" | null;

const markOf = (option: number, shown: SikaiAnswer | undefined): Mark => {
	if (!shown) return null;
	if (option === shown.right) return "right";
	return option === shown.answer ? "wrong" : null;
};

/**
 * Beside an option once answered: "The answer" in the stamp's ink, or "Your answer" when it wasn't.
 * `compact` (a line of code): on a phone only the icon shows, so the code keeps its width; the
 * words stay for screen readers.
 */
function OptionMark({ mark, compact = false }: { mark: Mark; compact?: boolean }) {
	if (!mark) return null;
	return (
		<span
			lang={getLocale()}
			className={cn(
				"ms-auto flex shrink-0 items-center gap-1 ps-3 font-mono font-semibold text-xs uppercase tracking-wide",
				mark === "right" ? "text-sk-stamp" : "text-sk-muted",
			)}
		>
			{mark === "right" ? <CheckIcon aria-hidden className="size-4" /> : <XIcon aria-hidden className="size-4" />}
			<span className={cn(compact && "max-sm:sr-only")}>
				{mark === "right" ? m.sikai_quiz_answer() : m.sikai_quiz_yours()}
			</span>
		</span>
	);
}

/** An option's row: pressable until answered; then only the right one is tinted. */
const rowClass = (shown: SikaiAnswer | undefined, mark: Mark) =>
	shown ? mark === "right" && "bg-sk-sel" : "cursor-pointer hover:bg-sk-sel has-checked:bg-sk-sel";

/** A choice quiz's choices: a radio each, the whole row pressable. */
function Choices({ quiz, name, picked, onPick, shown }: OptionsProps & { quiz: ChoiceQuiz }) {
	return (
		<div className="flex flex-col gap-1">
			{quiz.choices.map((choice, index) => {
				const mark = markOf(index, shown);
				return (
					<label
						// biome-ignore lint/suspicious/noArrayIndexKey: a quiz's choices are fixed text in a fixed order.
						key={index}
						className={cn("flex items-start gap-3 rounded-(--radius) px-3 py-2", rowClass(shown, mark))}
					>
						<input
							type="radio"
							name={name}
							value={index}
							checked={(shown ? shown.answer : picked) === index}
							onChange={() => onPick(index)}
							className="mt-1.5 size-4 shrink-0 accent-sk-brass-ink"
						/>
						<span className="min-w-0">
							<Inline runs={choice} />
						</span>
						<OptionMark mark={mark} />
					</label>
				);
			})}
		</div>
	);
}

/**
 * "Click the line": the code with its file's line numbers, each line with a letter or a digit a
 * radio (hidden: the line is the control, with the focus ring round it), the others only shown.
 * Long lines wrap, so nothing scrolls sideways.
 */
function Lines({ quiz, name, picked, onPick, shown }: OptionsProps & { quiz: LineQuiz }) {
	const pickable = new Set(quiz.pick);
	const start = quiz.code.start ?? 1;
	return (
		<figure className="min-w-0 overflow-hidden rounded-(--radius) border border-sk-hair bg-sk-card">
			{quiz.code.source ? (
				<figcaption className="truncate border-sk-hair border-b px-3 py-1 font-mono text-sk-muted text-xs">
					{quiz.code.source}
				</figcaption>
			) : null}
			<pre className="py-2 font-mono text-xs leading-relaxed sm:text-sm">
				<code className="block whitespace-pre-wrap wrap-anywhere">
					{tokenLines(quiz.code.code, quiz.code.lines).map((tokens, index) => {
						const number = (
							<span aria-hidden className="w-10 shrink-0 select-none pe-3 text-end text-sk-muted tabular-nums">
								{start + index}
							</span>
						);
						if (!pickable.has(index))
							return (
								// biome-ignore lint/suspicious/noArrayIndexKey: the code's lines are fixed text in a fixed order.
								<span key={index} aria-hidden className="flex px-2">
									{number}
									<span className="min-w-0">
										<LineTokens tokens={tokens} />
									</span>
								</span>
							);
						const mark = markOf(index, shown);
						return (
							<label
								// biome-ignore lint/suspicious/noArrayIndexKey: the code's lines are fixed text in a fixed order.
								key={index}
								className={cn(
									"flex px-2 has-focus-visible:ring-[3px] has-focus-visible:ring-ring has-focus-visible:ring-inset",
									rowClass(shown, mark),
									!shown && "has-checked:shadow-[inset_3px_0_0_var(--sk-brass-ink)]",
								)}
							>
								<input
									type="radio"
									name={name}
									value={index}
									checked={(shown ? shown.answer : picked) === index}
									onChange={() => onPick(index)}
									className="sr-only"
								/>
								{number}
								<span className="min-w-0 flex-1">
									<LineTokens tokens={tokens} />
								</span>
								<OptionMark mark={mark} compact />
							</label>
						);
					})}
				</code>
			</pre>
		</figure>
	);
}

/**
 * A quiz of a lesson (decision 0452), a slip tucked into the card: "Check yourself", the question,
 * then its choices, or its code to pick a line of. Signed in (a guest too): Check sends the answer,
 * the server says whether it is right; then the right option and the learner's are marked, the
 * verdict is stamped and announced, why it is right shows, and the same button reads Try again
 * (so the focus stays on it). The last answer is kept with the learner's place. Signed out: how to
 * check it, with Start as guest and Log in. The question and the code are the card's English; the
 * slip's own words are the page's language.
 */
export function QuizCard({ lesson, quiz }: { lesson: string; quiz: LearnQuizBlock }) {
	const { userId, answers, submit, pending } = useQuizAnswers(lesson);
	const returnTo = useReturnTo();
	const id = useId();
	const [picked, setPicked] = useState<number | null>(null);
	const [again, setAgain] = useState(false);
	const [nudge, setNudge] = useState(false);
	const saved = answers.find((answer) => answer.id === quiz.id);
	const shown = again ? undefined : saved;
	const locale = getLocale();
	const options: OptionsProps = {
		name: `${id}-option`,
		picked,
		shown,
		onPick: (option) => {
			setPicked(option);
			setNudge(false);
		},
	};
	const press = () => {
		if (pending) return;
		if (shown) {
			setAgain(true);
			setPicked(null);
			return;
		}
		if (picked === null) {
			setNudge(true);
			return;
		}
		submit(quiz.id, picked, () => setAgain(false));
	};
	return (
		<section
			aria-labelledby={`${id}-question`}
			className="sk-slip flex min-w-0 flex-col gap-4 px-4 py-4 sm:px-5"
			data-testid={`sikai-quiz-${quiz.id}`}
		>
			<fieldset disabled={Boolean(shown)} className="flex min-w-0 flex-col gap-3">
				<legend id={`${id}-question`} className="mb-3">
					<span lang={locale} className="block font-mono text-sk-muted text-xs uppercase tracking-wide">
						{m.sikai_quiz_label()}
					</span>
					<span className="mt-1 block font-semibold text-sk-ink">
						<Inline runs={quiz.question} />
					</span>
				</legend>
				{quiz.ask === "choice" ? <Choices quiz={quiz} {...options} /> : <Lines quiz={quiz} {...options} />}
			</fieldset>
			{shown ? (
				<div className="sk-prose flex flex-col gap-3 text-sk-read">
					<LessonBlocks blocks={shown.why} />
				</div>
			) : null}
			{userId ? (
				<div lang={locale} className="flex flex-wrap items-center gap-3">
					<Button
						variant={shown ? "ghost" : "default"}
						onClick={press}
						aria-disabled={pending}
						aria-busy={pending}
						data-testid="sikai-quiz-check"
					>
						{pending ? <Spinner aria-hidden /> : null}
						{shown ? m.sikai_quiz_again() : m.sikai_quiz_check()}
					</Button>
					<p role="status" className="text-sk-muted">
						{shown ? (
							<span className="sk-stamp text-sm">{shown.correct ? m.sikai_quiz_right() : m.sikai_quiz_wrong()}</span>
						) : nudge ? (
							m.sikai_quiz_pick_first()
						) : null}
					</p>
				</div>
			) : (
				<div lang={locale} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
					<p className="max-w-prose text-sk-muted">{m.sikai_quiz_sign_in()}</p>
					<div className="flex shrink-0 items-center gap-1">
						<Button asChild variant="ghost" size="sm">
							<Link to="/login" search={{ redirect: returnTo }}>
								{m.nav_login()}
							</Link>
						</Button>
						<StartGuestButton testId="sikai-quiz-start-guest" />
					</div>
				</div>
			)}
		</section>
	);
}
