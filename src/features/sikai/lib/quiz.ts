import type { LearnLesson } from "@/features/learn/schema";

/**
 * Whether a lesson has quizzes (decision 0452): its loader reads the learner's answers only then,
 * so a lesson without one asks the server for nothing more.
 */
export const hasQuizzes = (lesson: LearnLesson) =>
	lesson.sections.some((section) => section.blocks.some((block) => block.kind === "quiz"));
