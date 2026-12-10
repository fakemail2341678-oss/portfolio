/** Query keys of Sikai, the course at /dev/learn. */
export const sikaiKeys = {
	all: ["sikai"] as const,
	course: () => [...sikaiKeys.all, "course"] as const,
	lesson: (slug: string) => [...sikaiKeys.all, "lesson", slug] as const,
	search: (q: string) => [...sikaiKeys.all, "search", q] as const,
};
