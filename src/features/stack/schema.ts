import type { Paged } from "@/lib/list/paging";

export const STACK_SORTS = ["name", "-name", "category"] as const;
export type StackSort = (typeof STACK_SORTS)[number];

export const STACK_CATEGORIES = ["framework", "data", "ui", "i18n", "auth", "observability", "quality"] as const;
export type StackCategory = (typeof STACK_CATEGORIES)[number];

export const STACK_PAGE_SIZE = 6;

export type StackItem = {
	id: string;
	name: string;
	category: StackCategory;
	categoryLabel: string;
	description: string;
	url: string;
};

export type StackPage = Paged<StackItem>;

export type StackStats = { tools: number; categories: number };
