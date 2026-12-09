/** Query keys of the Learn course. */
export const learnKeys = {
	all: ["learn"] as const,
	course: () => [...learnKeys.all, "course"] as const,
	lesson: (slug: string) => [...learnKeys.all, "lesson", slug] as const,
	reference: (area: string) => [...learnKeys.all, "reference", area] as const,
	search: (q: string) => [...learnKeys.all, "search", q] as const,
};
