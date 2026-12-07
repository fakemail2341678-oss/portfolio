import type { PeopleInput, SettleUpInput } from "./schema";
import type { InsightsInput, SpendChartInput, SpendListInput, StatementInput } from "./search";

/**
 * Kharcha's queries (TanStack Query only). Every key starts with
 * the caller's id, so a change of session never shows another's data, and `kharchaKeys.user`
 * is what a moved `rev` refetches.
 */
export const kharchaKeys = {
	all: ["kharcha"] as const,
	user: (userId: string) => [...kharchaKeys.all, userId] as const,
	me: (userId: string) => [...kharchaKeys.user(userId), "me"] as const,
	/** Push on this device (decision 0380): the server's key and this sign-in's devices. */
	push: (userId: string) => [...kharchaKeys.user(userId), "push"] as const,
	home: (userId: string) => [...kharchaKeys.user(userId), "home"] as const,
	/** Every page of Spend the caller has read: what its collection holds (decision 0328). */
	spends: (userId: string) => [...kharchaKeys.user(userId), "spend"] as const,
	spend: (userId: string, input: SpendListInput) => [...kharchaKeys.spends(userId), input] as const,
	spendChart: (userId: string, input: SpendChartInput) => [...kharchaKeys.user(userId), "spend-chart", input] as const,
	/** Every expense page and panel the caller has read (decision 0328). */
	expenses: (userId: string) => [...kharchaKeys.user(userId), "expense"] as const,
	expense: (userId: string, expenseId: string) => [...kharchaKeys.expenses(userId), expenseId] as const,
	lists: (userId: string) => [...kharchaKeys.user(userId), "lists"] as const,
	merchants: (userId: string) => [...kharchaKeys.user(userId), "merchants"] as const,
	people: (userId: string, input: PeopleInput) => [...kharchaKeys.user(userId), "people", input] as const,
	friends: (userId: string) => [...kharchaKeys.user(userId), "friends"] as const,
	groups: (userId: string) => [...kharchaKeys.user(userId), "groups"] as const,
	/** Every group's thread the caller has read: the groups their pages show (decision 0329). */
	groupThreads: (userId: string) => [...kharchaKeys.user(userId), "group"] as const,
	groupThread: (userId: string, groupId: string) => [...kharchaKeys.groupThreads(userId), groupId] as const,
	/** Every friend's thread the caller has read (decision 0328). */
	friendThreads: (userId: string) => [...kharchaKeys.user(userId), "friend"] as const,
	friendThread: (userId: string, personId: string) => [...kharchaKeys.friendThreads(userId), personId] as const,
	groupTotals: (userId: string, groupId: string) => [...kharchaKeys.user(userId), "group-totals", groupId] as const,
	settleUp: (userId: string, input: SettleUpInput) => [...kharchaKeys.user(userId), "settle-up", input] as const,
	payment: (userId: string, paymentId: string) => [...kharchaKeys.user(userId), "payment", paymentId] as const,
	/** Task 94: budgets, recurring expenses and insights. */
	budgets: (userId: string) => [...kharchaKeys.user(userId), "budgets"] as const,
	recurring: (userId: string) => [...kharchaKeys.user(userId), "recurring"] as const,
	insights: (userId: string, tab: "overview" | "trends" | "statement", input: InsightsInput | StatementInput) =>
		[...kharchaKeys.user(userId), "insights", tab, input] as const,
	/** Outside `user`: a visitor without a session reads it too. */
	join: (token: string) => [...kharchaKeys.all, "join", token] as const,
	/** Outside `user`: polling it mustn't refetch itself. */
	rev: (userId: string) => [...kharchaKeys.all, "rev", userId] as const,
};
