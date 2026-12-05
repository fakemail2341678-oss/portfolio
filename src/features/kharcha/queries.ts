import { mutationOptions, queryOptions } from "@tanstack/react-query";
import type { Versioned } from "@/components/crud/use-crud-form";
import {
	createKharchaBudget,
	deleteKharchaBudget,
	listKharchaBudgets,
	updateKharchaBudget,
} from "@/functions/kharcha/budgets";
import {
	addKharchaPushSubscription,
	createKharchaComment,
	deleteKharchaComment,
	getKharchaPushSettings,
	reactKharchaComment,
	removeKharchaPushSubscription,
	setKharchaFocus,
	setKharchaNotificationsRead,
	setKharchaThreadRead,
	updateKharchaComment,
	updateKharchaNotifySettings,
} from "@/functions/kharcha/conversations";
import {
	createKharchaExpense,
	deleteKharchaExpense,
	getKharchaExpense,
	getKharchaMerchants,
	listKharchaSpend,
	restoreKharchaExpense,
	setKharchaNotDuplicate,
	updateKharchaExpense,
} from "@/functions/kharcha/expenses";
import {
	addKharchaFriend,
	listKharchaFriends,
	setKharchaFriendEmail,
	updateKharchaFriend,
} from "@/functions/kharcha/friends";
import {
	addKharchaGroupMember,
	addKharchaNewGroupMember,
	createKharchaGroup,
	getKharchaGroup,
	getKharchaGroupTotals,
	leaveKharchaGroup,
	listKharchaGroups,
	removeKharchaGroupMember,
	setKharchaGroupArchived,
	updateKharchaGroup,
} from "@/functions/kharcha/groups";
import {
	getKharchaInsightsOverview,
	getKharchaInsightsTrends,
	getKharchaStatement,
} from "@/functions/kharcha/insights";
import { acceptKharchaInvite, inviteKharchaFriend } from "@/functions/kharcha/invites";
import { getKharchaInvite } from "@/functions/kharcha/join";
import {
	createKharchaCategory,
	createKharchaMethod,
	createKharchaRule,
	createKharchaTag,
	deleteKharchaCategory,
	deleteKharchaMethod,
	deleteKharchaRule,
	deleteKharchaTag,
	getKharchaLists,
	reorderKharchaCategories,
	reorderKharchaMethods,
	reorderKharchaRules,
	updateKharchaCategory,
	updateKharchaMethod,
	updateKharchaRule,
	updateKharchaTag,
} from "@/functions/kharcha/lists";
import {
	completeKharchaOnboarding,
	getKharchaHome,
	getKharchaMe,
	getKharchaRev,
	updateKharchaProfile,
} from "@/functions/kharcha/me";
import {
	createKharchaPayment,
	deleteKharchaPayment,
	getKharchaPayment,
	restoreKharchaPayment,
	updateKharchaPayment,
} from "@/functions/kharcha/payments";
import {
	createKharchaDraft,
	deleteKharchaDraft,
	getKharchaReceiptReading,
	getKharchaUploadSettings,
} from "@/functions/kharcha/receipts";
import {
	createKharchaRecurring,
	deleteKharchaRecurring,
	listKharchaRecurring,
	setKharchaRecurringPaused,
	skipKharchaRecurring,
	updateKharchaRecurring,
} from "@/functions/kharcha/recurring";
import { getKharchaSettleUp, remindKharchaFriend } from "@/functions/kharcha/settle";
import {
	createKharchaSearch,
	deleteKharchaSearch,
	getKharchaSpendChart,
	importKharchaSpend,
	reorderKharchaSearches,
	setKharchaSearchName,
	updateKharchaExpenses,
} from "@/functions/kharcha/spend";
import { getKharchaFriendThread, getKharchaGroupThread, listKharchaPeople } from "@/functions/kharcha/threads";
import { deletedAlready } from "@/lib/crud/write-endings";
import type { PushEndpointInput, PushSubscriptionInput } from "@/lib/push/schema";
import { poll } from "@/lib/query";
import { kharchaKeys } from "./keys";
import type {
	AddFriendInput,
	BulkInput,
	CreateBudgetInput,
	CreateCategoryInput,
	CreateCommentInput,
	CreateDraftInput,
	CreateExpenseInput,
	CreateGroupInput,
	CreatePaymentInput,
	CreateRuleInput,
	FriendEmailInput,
	ImportInput,
	InviteInput,
	NewGroupMemberInput,
	NotifySettingsInput,
	OnboardingInput,
	PeopleInput,
	ProfileInput,
	ReactInput,
	RepeatExpenseInput,
	SettleUpInput,
	SkipRecurringInput,
	UpdateCategoryInput,
	UpdateCommentInput,
	UpdateExpenseInput,
	UpdateFriendInput,
	UpdateGroupInput,
	UpdateMethodInput,
	UpdatePaymentInput,
	UpdateRuleInput,
} from "./schema";
import type { InsightsInput, SpendChartInput, SpendListInput, StatementInput } from "./search";
import type { KharchaLists } from "./types";

/** What the budget form sends: a new budget, or (with `month`) a monthly one's own amount for this month with its save. */
export type BudgetFormInput = CreateBudgetInput & { month?: { month: string; amountMinor: number | null } };

/** A list form's save: a new item's fields, or (`edit`) the changed item with its id. */
export type ListSave<New, Edit> = { fields: New; edit?: undefined } | { fields?: undefined; edit: Edit };

/** The lists the caller orders themselves (tags run by name). */
type OrderedList = "categories" | "methods" | "rules";

export const kharchaMeQueryOptions = (userId: string) =>
	queryOptions({ queryKey: kharchaKeys.me(userId), queryFn: () => getKharchaMe() });

/** Push on this device (decision 0380), for Settings → Notifications. */
export const kharchaPushQueryOptions = (userId: string) =>
	queryOptions({ queryKey: kharchaKeys.push(userId), queryFn: () => getKharchaPushSettings() });

export const kharchaHomeQueryOptions = (userId: string) =>
	queryOptions({ queryKey: kharchaKeys.home(userId), queryFn: () => getKharchaHome() });

export const kharchaSpendQueryOptions = (userId: string, input: SpendListInput) =>
	queryOptions({ queryKey: kharchaKeys.spend(userId, input), queryFn: () => listKharchaSpend({ data: input }) });

/** Spend's chart (Task 93): the search summed by what it groups by, per currency. */
export const kharchaSpendChartQueryOptions = (userId: string, input: SpendChartInput) =>
	queryOptions({
		queryKey: kharchaKeys.spendChart(userId, input),
		queryFn: () => getKharchaSpendChart({ data: input }),
	});

export const kharchaExpenseQueryOptions = (userId: string, expenseId: string) =>
	queryOptions({
		queryKey: kharchaKeys.expense(userId, expenseId),
		queryFn: () => getKharchaExpense({ data: { expenseId } }),
	});

export const kharchaListsQueryOptions = (userId: string) =>
	queryOptions({ queryKey: kharchaKeys.lists(userId), queryFn: () => getKharchaLists() });

export const kharchaMerchantsQueryOptions = (userId: string) =>
	queryOptions({ queryKey: kharchaKeys.merchants(userId), queryFn: () => getKharchaMerchants() });

/** `/people` (Task 90): the caller's friends and groups matching the search. */
export const kharchaPeopleQueryOptions = (userId: string, input: PeopleInput) =>
	queryOptions({ queryKey: kharchaKeys.people(userId, input), queryFn: () => listKharchaPeople({ data: input }) });

/** Who the caller can split with: the expense dialog's "Split with". */
export const kharchaFriendsQueryOptions = (userId: string) =>
	queryOptions({ queryKey: kharchaKeys.friends(userId), queryFn: () => listKharchaFriends() });

export const kharchaGroupsQueryOptions = (userId: string) =>
	queryOptions({ queryKey: kharchaKeys.groups(userId), queryFn: () => listKharchaGroups() });

/** One group with its members (the expense dialog's "Split with" a group). */
export const kharchaGroupQueryOptions = (userId: string, groupId: string) =>
	queryOptions({
		queryKey: [...kharchaKeys.user(userId), "group-view", groupId],
		queryFn: () => getKharchaGroup({ data: { groupId } }),
	});

export const kharchaGroupThreadQueryOptions = (userId: string, groupId: string) =>
	queryOptions({
		queryKey: kharchaKeys.groupThread(userId, groupId),
		queryFn: () => getKharchaGroupThread({ data: { groupId } }),
	});

export const kharchaFriendThreadQueryOptions = (userId: string, personId: string) =>
	queryOptions({
		queryKey: kharchaKeys.friendThread(userId, personId),
		queryFn: () => getKharchaFriendThread({ data: { personId } }),
	});

/** A group's Totals tab (Task 91). */
export const kharchaGroupTotalsQueryOptions = (userId: string, groupId: string) =>
	queryOptions({
		queryKey: kharchaKeys.groupTotals(userId, groupId),
		queryFn: () => getKharchaGroupTotals({ data: { groupId } }),
	});

/** The settle-up dialog's choices (Task 91): in a group, with a friend, or every open balance. */
export const kharchaSettleUpQueryOptions = (userId: string, input: SettleUpInput) =>
	queryOptions({ queryKey: kharchaKeys.settleUp(userId, input), queryFn: () => getKharchaSettleUp({ data: input }) });

/** One payment, to edit (a card's "Edit"). */
export const kharchaPaymentQueryOptions = (userId: string, paymentId: string) =>
	queryOptions({
		queryKey: kharchaKeys.payment(userId, paymentId),
		queryFn: () => getKharchaPayment({ data: { paymentId } }),
	});

/** An invite link's public lookup (`/join/$token`). */
export const kharchaJoinQueryOptions = (token: string) =>
	queryOptions({ queryKey: kharchaKeys.join(token), queryFn: () => getKharchaInvite({ data: { token } }) });

/** Whether receipts can be uploaded here (Cloudinary is configured), and read by the AI (Gemini too, decision 0378). */
export const kharchaUploadsQueryOptions = () =>
	queryOptions({
		queryKey: [...kharchaKeys.all, "uploads"],
		queryFn: () => getKharchaUploadSettings(),
		staleTime: Number.POSITIVE_INFINITY,
	});

/** Every 15 s while the page is visible, and on focus; the shell compares it. The first tick waits (0306). */
export const kharchaRevQueryOptions = (userId: string) =>
	queryOptions({ queryKey: kharchaKeys.rev(userId), queryFn: () => getKharchaRev(), ...poll(15_000) });

/** Insights' budgets and Home's progress (Task 94). */
export const kharchaBudgetsQueryOptions = (userId: string) =>
	queryOptions({ queryKey: kharchaKeys.budgets(userId), queryFn: () => listKharchaBudgets() });

/** Settings → Recurring (Task 94). */
export const kharchaRecurringQueryOptions = (userId: string) =>
	queryOptions({ queryKey: kharchaKeys.recurring(userId), queryFn: () => listKharchaRecurring() });

export const kharchaOverviewQueryOptions = (userId: string, input: InsightsInput) =>
	queryOptions({
		queryKey: kharchaKeys.insights(userId, "overview", input),
		queryFn: () => getKharchaInsightsOverview({ data: input }),
	});

export const kharchaTrendsQueryOptions = (userId: string, input: InsightsInput) =>
	queryOptions({
		queryKey: kharchaKeys.insights(userId, "trends", input),
		queryFn: () => getKharchaInsightsTrends({ data: input }),
	});

export const kharchaStatementQueryOptions = (userId: string, input: StatementInput) =>
	queryOptions({
		queryKey: kharchaKeys.insights(userId, "statement", input),
		queryFn: () => getKharchaStatement({ data: input }),
	});

/*
 * Every write is run by the write engine (useCrudMutation, decisions 0305, 0328 and 0329): its
 * `invalidate` refreshes inside the write, so these say only what is sent. A delete sent again
 * after it landed finds nothing: done (`deletedAlready`, 0321).
 */
export const kharchaMutations = {
	/** The budget form's new budget (useCrudForm, decision 0360). */
	createBudget: () =>
		mutationOptions({
			mutationFn: ({ month: _month, ...data }: BudgetFormInput) => createKharchaBudget({ data }),
		}),
	/** The budget form's save: its version travels as the form hook's `updatedAt`; this month's own amount with it. */
	updateBudget: () =>
		mutationOptions({
			mutationFn: ({ id, updatedAt, amountMinor, startsOn, month }: BudgetFormInput & Versioned) =>
				updateKharchaBudget({
					data: { budgetId: id, version: Number(updatedAt), amountMinor, startsOn, ...(month ? { month } : {}) },
				}),
		}),
	/** "Repeat…" on an expense (useCrudForm). */
	createRecurring: () =>
		mutationOptions({ mutationFn: (data: RepeatExpenseInput) => createKharchaRecurring({ data }) }),
	/** A recurring expense's cadence and end; its version travels as the form hook's `updatedAt`. */
	updateRecurring: () =>
		mutationOptions({
			mutationFn: ({ id, updatedAt, expenseId: _expenseId, ...cadence }: RepeatExpenseInput & Versioned) =>
				updateKharchaRecurring({ data: { ...cadence, recurringId: id, version: Number(updatedAt) } }),
		}),
	/*
	 * The Settings tabs' forms (useCrudForm, decision 0360): a new item of a list, or with its
	 * `id` one changed (unversioned: the last save wins). Each answers with all the lists.
	 */
	saveCategory: () =>
		mutationOptions({
			mutationFn: ({ edit, fields }: ListSave<CreateCategoryInput, UpdateCategoryInput>) =>
				edit ? updateKharchaCategory({ data: edit }) : createKharchaCategory({ data: fields }),
		}),
	/** A tag or a method by its name: from Settings, or a tag typed in the expense dialog (made before the expense is sent). */
	saveName: () =>
		mutationOptions({
			mutationFn: ({
				list,
				edit,
				fields,
			}: { list: "tag" | "method" } & ListSave<{ name: string }, UpdateMethodInput>) =>
				list === "tag"
					? edit
						? updateKharchaTag({ data: { id: edit.id, name: edit.name } })
						: createKharchaTag({ data: fields })
					: edit
						? updateKharchaMethod({ data: edit })
						: createKharchaMethod({ data: fields }),
		}),
	saveRule: () =>
		mutationOptions({
			mutationFn: ({ edit, fields }: ListSave<CreateRuleInput, UpdateRuleInput>) =>
				edit ? updateKharchaRule({ data: edit }) : createKharchaRule({ data: fields }),
		}),
	/** Task 94: a budget gone (its alerts with it). */
	deleteBudget: () =>
		mutationOptions({
			mutationFn: (budgetId: string) => deleteKharchaBudget({ data: { budgetId } }).catch(deletedAlready),
		}),
	/** Task 94: the next one skipped, named by its day (sent again, it skips nothing more). */
	skipRecurring: () => mutationOptions({ mutationFn: (data: SkipRecurringInput) => skipKharchaRecurring({ data }) }),
	pauseRecurring: () =>
		mutationOptions({
			mutationFn: (data: { recurringId: string; paused: boolean }) => setKharchaRecurringPaused({ data }),
		}),
	deleteRecurring: () =>
		mutationOptions({
			mutationFn: (recurringId: string) => deleteKharchaRecurring({ data: { recurringId } }).catch(deletedAlready),
		}),
	/** A new order for one of the caller's lists: all of its ids. */
	reorderList: () =>
		mutationOptions({
			mutationFn: ({ list, ids }: { list: OrderedList; ids: string[] }) =>
				(list === "categories"
					? reorderKharchaCategories
					: list === "methods"
						? reorderKharchaMethods
						: reorderKharchaRules)({ data: { ids } }),
		}),
	/** One item of the caller's lists gone; `label` is what its Undo toast names, never sent. */
	deleteListItem: () =>
		mutationOptions({
			mutationFn: ({ list, id }: { list: keyof KharchaLists; id: string; label: string }) =>
				({
					categories: deleteKharchaCategory,
					tags: deleteKharchaTag,
					methods: deleteKharchaMethod,
					rules: deleteKharchaRule,
				})
					[list]({ data: { id } })
					.catch(deletedAlready),
		}),
	bulk: () => mutationOptions({ mutationFn: (data: BulkInput) => updateKharchaExpenses({ data }) }),
	saveSearch: () =>
		mutationOptions({
			mutationFn: (data: { id: string; name: string; query: string }) => createKharchaSearch({ data }),
		}),
	renameSearch: () =>
		mutationOptions({ mutationFn: (data: { id: string; name: string }) => setKharchaSearchName({ data }) }),
	reorderSearches: () => mutationOptions({ mutationFn: (ids: string[]) => reorderKharchaSearches({ data: { ids } }) }),
	deleteSearch: () =>
		mutationOptions({ mutationFn: (id: string) => deleteKharchaSearch({ data: { id } }).catch(deletedAlready) }),
	importSpend: () => mutationOptions({ mutationFn: (data: ImportInput) => importKharchaSpend({ data }) }),
	onboard: () => mutationOptions({ mutationFn: (data: OnboardingInput) => completeKharchaOnboarding({ data }) }),
	addFriend: () => mutationOptions({ mutationFn: (data: AddFriendInput) => addKharchaFriend({ data }) }),
	createGroup: () => mutationOptions({ mutationFn: (data: CreateGroupInput) => createKharchaGroup({ data }) }),
	createExpense: () => mutationOptions({ mutationFn: (data: CreateExpenseInput) => createKharchaExpense({ data }) }),
	updateExpense: () => mutationOptions({ mutationFn: (data: UpdateExpenseInput) => updateKharchaExpense({ data }) }),
	/** To the trash or back; sent again after it landed, the server answers with the expense (decision 0328). */
	trashExpense: () =>
		mutationOptions({
			mutationFn: ({ expenseId, restore }: { expenseId: string; restore: boolean }) =>
				restore ? restoreKharchaExpense({ data: { expenseId } }) : deleteKharchaExpense({ data: { expenseId } }),
		}),
	markDuplicate: () =>
		mutationOptions({ mutationFn: (data: { expenseId: string; ok: boolean }) => setKharchaNotDuplicate({ data }) }),
	/** A receipt draft with the browser's id: sent again, it finds its row (decision 0329). */
	createDraft: () => mutationOptions({ mutationFn: (data: CreateDraftInput) => createKharchaDraft({ data }) }),
	deleteDraft: () =>
		mutationOptions({ mutationFn: (id: string) => deleteKharchaDraft({ data: { id } }).catch(deletedAlready) }),
	/** "Read the receipt" (decision 0378): the AI's reading of one receipt, for the dialog to fill. Nothing is saved. */
	readReceipt: () => mutationOptions({ mutationFn: (id: string) => getKharchaReceiptReading({ data: { id } }) }),
	updateFriend: () => mutationOptions({ mutationFn: (data: UpdateFriendInput) => updateKharchaFriend({ data }) }),
	setFriendEmail: () => mutationOptions({ mutationFn: (data: FriendEmailInput) => setKharchaFriendEmail({ data }) }),
	invite: () => mutationOptions({ mutationFn: (data: InviteInput) => inviteKharchaFriend({ data }) }),
	acceptInvite: () => mutationOptions({ mutationFn: (token: string) => acceptKharchaInvite({ data: { token } }) }),
	/** The group's details at the `version` they were loaded at (an edit queued behind another chains it). */
	updateGroup: () => mutationOptions({ mutationFn: (data: UpdateGroupInput) => updateKharchaGroup({ data }) }),
	/** Archived or back; sent again, the group is already so and nothing is written. */
	archiveGroup: () =>
		mutationOptions({
			mutationFn: (data: { groupId: string; archived: boolean }) => setKharchaGroupArchived({ data }),
		}),
	/** A friend into the group; sent again after it landed, they are in it and nothing more happens (decision 0329). */
	addMember: () =>
		mutationOptions({
			mutationFn: (data: { groupId: string; personId: string }) => addKharchaGroupMember({ data }),
		}),
	addNewMember: () =>
		mutationOptions({ mutationFn: (data: NewGroupMemberInput) => addKharchaNewGroupMember({ data }) }),
	removeMember: () =>
		mutationOptions({
			mutationFn: (data: { groupId: string; personId: string }) => removeKharchaGroupMember({ data }),
		}),
	createPayment: () => mutationOptions({ mutationFn: (data: CreatePaymentInput) => createKharchaPayment({ data }) }),
	updatePayment: () => mutationOptions({ mutationFn: (data: UpdatePaymentInput) => updateKharchaPayment({ data }) }),
	/** To the trash or back; sent again after it landed, the server answers with the payment (decision 0328). */
	trashPayment: () =>
		mutationOptions({
			mutationFn: ({ paymentId, restore }: { paymentId: string; restore: boolean }) =>
				restore ? restoreKharchaPayment({ data: { paymentId } }) : deleteKharchaPayment({ data: { paymentId } }),
		}),
	remind: () => mutationOptions({ mutationFn: (personId: string) => remindKharchaFriend({ data: { personId } }) }),
	updateProfile: () => mutationOptions({ mutationFn: (data: ProfileInput) => updateKharchaProfile({ data }) }),
	comment: () => mutationOptions({ mutationFn: (data: CreateCommentInput) => createKharchaComment({ data }) }),
	editComment: () => mutationOptions({ mutationFn: (data: UpdateCommentInput) => updateKharchaComment({ data }) }),
	/** A delete sent again after it landed finds nothing: done (`deletedAlready`, 0321). */
	deleteComment: () =>
		mutationOptions({
			mutationFn: (commentId: string) => deleteKharchaComment({ data: { commentId } }).catch(deletedAlready),
		}),
	react: () => mutationOptions({ mutationFn: (data: ReactInput) => reactKharchaComment({ data }) }),
	readThread: () => mutationOptions({ mutationFn: (thread: string) => setKharchaThreadRead({ data: { thread } }) }),
	/** These notifications read, or every one when no ids are given. */
	readNotifications: () =>
		mutationOptions({
			mutationFn: (ids?: string[]) => setKharchaNotificationsRead({ data: ids ? { ids } : {} }),
		}),
	notifySettings: () =>
		mutationOptions({ mutationFn: (data: NotifySettingsInput) => updateKharchaNotifySettings({ data }) }),
	focus: () => mutationOptions({ mutationFn: (focus: boolean) => setKharchaFocus({ data: { focus } }) }),
	addPush: () => mutationOptions({ mutationFn: (data: PushSubscriptionInput) => addKharchaPushSubscription({ data }) }),
	removePush: () =>
		mutationOptions({ mutationFn: (data: PushEndpointInput) => removeKharchaPushSubscription({ data }) }),
	leaveGroup: () => mutationOptions({ mutationFn: (groupId: string) => leaveKharchaGroup({ data: { groupId } }) }),
};
