/** Query keys of Sikai, the course at /dev/learn. */
export const sikaiKeys = {
	all: ["sikai"] as const,
	course: () => [...sikaiKeys.all, "course"] as const,
	lesson: (slug: string) => [...sikaiKeys.all, "lesson", slug] as const,
	search: (q: string) => [...sikaiKeys.all, "search", q] as const,
	/** One learner's progress (decision 0451): keyed by the user ("" signed out), so the next one in the tab never sees it. */
	progress: (userId: string) => [...sikaiKeys.all, "progress", userId] as const,
	/** One learner's answers to one lesson's quizzes (decision 0452), keyed by the user as progress is. */
	answers: (userId: string, lesson: string) => [...sikaiKeys.all, "answers", userId, lesson] as const,
};
