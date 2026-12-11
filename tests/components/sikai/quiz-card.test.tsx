// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LearnQuizBlock } from "@/features/learn/schema";
import { QuizCard } from "@/features/sikai/components/quiz-card";
import type { SikaiAnswer } from "@/features/sikai/schema";
import { m } from "@/paraglide/messages";

/**
 * A Sikai quiz (decision 0452): signed out it says how to check, signed in Check asks for a pick
 * first, sends it, and once answered marks the right option and the learner's, stamps the verdict,
 * shows why, and offers Try again.
 */
const quiz = vi.hoisted(() => ({
	state: {
		userId: "asha" as string | null,
		answers: [] as SikaiAnswer[],
		pending: false,
		submit: vi.fn<(quiz: string, answer: number, onAnswered: () => void) => void>(),
	},
}));
vi.mock("@/features/sikai/hooks/use-quiz-answers", () => ({ useQuizAnswers: () => quiz.state }));
vi.mock("@/hooks/use-return-to", () => ({ useReturnTo: () => "/dev/learn/lesson" }));
vi.mock("@/features/sikai/components/sikai-account-menu", () => ({
	StartGuestButton: ({ testId }: { testId?: string }) => <button type="button" data-testid={testId} />,
}));
vi.mock("@tanstack/react-router", () => ({
	Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));

const text = (value: string) => [{ kind: "text" as const, text: value }];

const CHOICE: LearnQuizBlock = {
	kind: "quiz",
	id: "loader",
	ask: "choice",
	question: text("Where is first-paint data read?"),
	choices: [text("In an effect"), text("In the loader"), text("In a click handler")],
};

const LINE: LearnQuizBlock = {
	kind: "quiz",
	id: "guard",
	ask: "line",
	question: text("Which line checks the permission?"),
	code: {
		kind: "code",
		lang: "ts",
		code: "const a = 1;\nrequirePermission();\nreturn a;",
		source: "src/x.ts",
		start: 10,
	},
	pick: [0, 1],
};

const answer = (patch: Partial<SikaiAnswer>): SikaiAnswer => ({
	id: "loader",
	answer: 0,
	correct: false,
	answeredAt: "2026-12-12T00:00:00.000Z",
	right: 1,
	why: [{ kind: "paragraph", text: text("The loader awaits it.") }],
	...patch,
});

beforeEach(() => {
	quiz.state = { userId: "asha", answers: [], pending: false, submit: vi.fn() };
});

describe("QuizCard", () => {
	it("asks for a pick before Check, then sends the picked choice", () => {
		render(<QuizCard lesson="lesson" quiz={CHOICE} />);
		const check = screen.getByTestId("sikai-quiz-check");
		fireEvent.click(check);
		expect(screen.getByRole("status").textContent).toBe(m.sikai_quiz_pick_first());
		expect(quiz.state.submit).not.toHaveBeenCalled();
		fireEvent.click(screen.getByRole("radio", { name: /In the loader/ }));
		expect(screen.getByRole("status").textContent).toBe("");
		fireEvent.click(check);
		expect(quiz.state.submit).toHaveBeenCalledWith("loader", 1, expect.any(Function));
	});

	it("sends nothing while an answer is on its way", () => {
		quiz.state.pending = true;
		render(<QuizCard lesson="lesson" quiz={CHOICE} />);
		fireEvent.click(screen.getByRole("radio", { name: /In the loader/ }));
		const check = screen.getByTestId("sikai-quiz-check");
		expect(check.getAttribute("aria-busy")).toBe("true");
		fireEvent.click(check);
		expect(quiz.state.submit).not.toHaveBeenCalled();
	});

	it("marks a wrong answer and the right one, shows why, and lets the learner try again", () => {
		quiz.state.answers = [answer({ answer: 0, correct: false, right: 1 })];
		render(<QuizCard lesson="lesson" quiz={CHOICE} />);
		expect(screen.getByRole("status").textContent).toBe(m.sikai_quiz_wrong());
		expect(screen.getByText(m.sikai_quiz_answer())).toBeTruthy();
		expect(screen.getByText(m.sikai_quiz_yours())).toBeTruthy();
		expect(screen.getByText("The loader awaits it.")).toBeTruthy();
		expect((screen.getByRole("radio", { name: /In an effect/ }) as HTMLInputElement).checked).toBe(true);
		const again = screen.getByTestId("sikai-quiz-check");
		expect(again.textContent).toBe(m.sikai_quiz_again());
		fireEvent.click(again);
		expect(screen.getByTestId("sikai-quiz-check").textContent).toBe(m.sikai_quiz_check());
		expect(screen.queryByText("The loader awaits it.")).toBeNull();
		expect(screen.getAllByRole("radio").some((radio) => (radio as HTMLInputElement).checked)).toBe(false);
	});

	it("stamps a right answer with the answer's mark only", () => {
		quiz.state.answers = [answer({ answer: 1, correct: true, right: 1 })];
		render(<QuizCard lesson="lesson" quiz={CHOICE} />);
		expect(screen.getByRole("status").textContent).toBe(m.sikai_quiz_right());
		expect(screen.queryByText(m.sikai_quiz_yours())).toBeNull();
	});

	it("lets the learner pick a line of code, numbered from the code's start, and only the pickable ones", () => {
		render(<QuizCard lesson="lesson" quiz={LINE} />);
		expect(screen.getByText("src/x.ts")).toBeTruthy();
		expect(screen.getAllByRole("radio")).toHaveLength(2);
		expect(screen.getByText("12")).toBeTruthy();
		fireEvent.click(screen.getAllByRole("radio")[1] as HTMLElement);
		fireEvent.click(screen.getByTestId("sikai-quiz-check"));
		expect(quiz.state.submit).toHaveBeenCalledWith("guard", 1, expect.any(Function));
	});

	it("marks an answered line with its compact mark", () => {
		quiz.state.answers = [answer({ id: "guard", answer: 0, correct: false, right: 1 })];
		render(
			<QuizCard
				lesson="lesson"
				quiz={{ ...LINE, code: { ...LINE.code, source: undefined, start: undefined } } as LearnQuizBlock}
			/>,
		);
		expect(screen.queryByText("src/x.ts")).toBeNull();
		expect(screen.getByText("1")).toBeTruthy();
		expect(screen.getByText(m.sikai_quiz_yours())).toBeTruthy();
		expect(screen.getByText(m.sikai_quiz_answer())).toBeTruthy();
	});

	it("signed out, says how to check, with Log in and Start as guest", () => {
		quiz.state.userId = null;
		render(<QuizCard lesson="lesson" quiz={CHOICE} />);
		expect(screen.getByText(m.sikai_quiz_sign_in())).toBeTruthy();
		expect(screen.getByRole("link", { name: m.nav_login() }).getAttribute("href")).toBe("/login");
		expect(screen.getByTestId("sikai-quiz-start-guest")).toBeTruthy();
		expect(screen.queryByTestId("sikai-quiz-check")).toBeNull();
	});
});
