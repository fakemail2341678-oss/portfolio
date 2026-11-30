/** Query keys of the Learn page. */
export const learnKeys = {
	all: ["learn"] as const,
	path: () => [...learnKeys.all, "path"] as const,
	reference: (area: string) => [...learnKeys.all, "reference", area] as const,
	search: (q: string) => [...learnKeys.all, "search", q] as const,
};
