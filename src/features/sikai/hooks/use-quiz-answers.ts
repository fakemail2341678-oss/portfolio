import { useSuspenseQuery } from "@tanstack/react-query";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { useSession } from "@/hooks/use-session";
import { sikaiKeys } from "../keys";
import { sikaiAnswersQueryOptions, sikaiMutations } from "../queries";

/**
 * The learner's answers to a lesson's quizzes (decision 0452), as the loader read them: each with
 * the right answer and why. `userId` is null signed out (no answers, nothing to send). `submit`
 * sends an answer and waits for the server's verdict (it alone knows the answer), then the
 * answers are read again; `pending` is true meanwhile. A refusal shows as a toast.
 */
export function useQuizAnswers(lesson: string) {
	const session = useSession();
	const userId = session?.user.id ?? null;
	const { data: answers } = useSuspenseQuery(sikaiAnswersQueryOptions(userId, lesson));
	const write = useCrudMutation(sikaiMutations.submitAnswer(), {
		invalidate: [sikaiKeys.answers(userId ?? "", lesson)],
	});
	const submit = (quiz: string, answer: number, onAnswered: () => void) =>
		write.mutate({ lesson, quiz, answer }, { onSuccess: onAnswered });
	return { userId, answers, submit, pending: write.isPending };
}
