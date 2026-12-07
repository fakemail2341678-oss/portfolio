import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";
import { formatNumber } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { getKharchaHome, getKharchaMe } from "../../../../../.storybook/mocks/functions/kharcha/me";
import {
	kharchaPeople,
	sampleKharchaDetail,
	sampleKharchaDraft,
	sampleKharchaExpense,
	sampleKharchaHome,
	sampleKharchaMe,
	sampleKharchaSession,
	sampleKharchaSpend,
} from "../../../../../.storybook/mocks/kharcha";
import { withKharcha } from "../../../../../.storybook/mocks/kharcha-section";
import { KharchaHome } from "../../home/components/kharcha-home-page";
import type { SpendSearch } from "../../search";
import { SettingsView } from "../../settings/components/settings-page";
import { KharchaShell } from "../../shell/components/kharcha-shell";
import { SpendView } from "../../spend/components/spend-page";
import { newDraft } from "../lib/split-model";
import ExpenseDialog from "./expense-dialog";
import { ExpensePanel } from "./expense-panel";
import ReceiptViewer from "./receipt-dialog";
import SplitDialog from "./split-dialog";

/** Task 89's screens: the expense dialog, the expense, receipts, Spend, Settings and Home's to-dos. */
function Screen({ children }: { children: React.ReactNode }) {
	return <KharchaShell>{children}</KharchaShell>;
}

const meta = {
	title: "Kharcha/Expenses",
	component: Screen,
	decorators: [withKharcha],
	args: { children: null },
	parameters: {
		layout: "fullscreen",
		app: { session: sampleKharchaSession, route: "/app/kharcha/spend" },
	},
	beforeEach: () => {
		getKharchaMe.mockResolvedValue(sampleKharchaMe);
	},
} satisfies Meta<typeof Screen>;
export default meta;
type Story = StoryObj<typeof meta>;

const userId = sampleKharchaSession.user.id;
const spendSearch: SpendSearch = { q: "", view: "list", groupBy: "category", chart: "bar", sort: "-date", page: 1 };

/**
 * Add expense: amount (Devanagari digits read too), currency and date, the merchant with
 * its completion, then the caller's own category, method and tags. Typing a merchant a rule
 * knows fills the category (Bhatbhateni: Groceries).
 */
export const AddExpense: Story = {
	args: { children: <ExpenseDialog me={sampleKharchaMe} userId={userId} onClose={() => undefined} /> },
	play: async ({ canvasElement, userEvent }) => {
		const body = within(canvasElement.ownerDocument.body);
		const dialog = await body.findByTestId("kharcha-expense-dialog");
		await userEvent.type(
			within(dialog).getByRole("combobox", { name: new RegExp(m.kharcha_field_merchant()) }),
			"Bhatbhateni",
		);
		await waitFor(() =>
			expect(within(dialog).getByRole("combobox", { name: m.kharcha_field_category() })).toHaveTextContent("Groceries"),
		);
		await waitFor(() => expect(within(dialog).getByTestId("kharcha-receipts")).toBeVisible());
	},
};

/** Editing: everything as it was saved, its receipt among them. */
export const EditExpense: Story = {
	args: {
		children: (
			<ExpenseDialog me={sampleKharchaMe} userId={userId} expense={sampleKharchaDetail} onClose={() => undefined} />
		),
	},
	play: async ({ canvasElement }) => {
		const dialog = await within(canvasElement.ownerDocument.body).findByTestId("kharcha-expense-dialog");
		await expect(
			within(dialog).getByRole("button", { name: m.kharcha_receipt_open({ number: formatNumber(1) }) }),
		).toBeVisible();
	},
};

/** The expense: its part for the caller, a possible duplicate to dismiss, its receipt and its history. */
export const Expense: Story = {
	args: {
		children: (
			<main className="max-w-xl p-6">
				<ExpensePanel expense={sampleKharchaDetail} userId={userId} />
			</main>
		),
	},
	play: async ({ canvas }) => {
		await expect(await canvas.findByRole("button", { name: m.kharcha_duplicate_dismiss() })).toBeVisible();
		await expect(canvas.getByTestId("kharcha-expense")).toHaveTextContent("Groceries");
		await expect(canvas.queryByTestId("kharcha-expense-split")).toBeNull();
		await expect(canvas.getByRole("heading", { name: m.kharcha_expense_history() })).toBeVisible();
	},
};

/** A shared expense (decision 0330): the hero amount, who paid, each one's share, the caller's in words, the total ruled twice. */
export const SharedExpense: Story = {
	args: {
		children: (
			<main className="w-95 p-6">
				<ExpensePanel
					expense={{ ...sampleKharchaDetail, ...sampleKharchaExpense, fixes: [], duplicates: [] }}
					userId={userId}
				/>
			</main>
		),
	},
	play: async ({ canvas }) => {
		const split = await canvas.findByTestId("kharcha-expense-split");
		await expect(within(split).getByRole("heading", { name: m.kharcha_split_paid_by() })).toBeVisible();
		await expect(canvas.getByTestId("kharcha-expense-my-share")).toHaveTextContent(
			m.kharcha_kit_you_owe_name({ name: "Asha" }),
		);
		await expect(split).toHaveTextContent(m.kharcha_expense_total());
	},
};

/** The split as its own step (Task 115a): exact amounts short of the total, hatched, with Give it to and "Assigned X of Y". */
export const SplitStep: Story = {
	args: {
		children: (
			<SplitDialog
				draft={{
					...newDraft(
						[kharchaPeople.me.id, kharchaPeople.asha.id, kharchaPeople.bikash.id],
						kharchaPeople.me.id,
						"exact",
					),
					payer: kharchaPeople.asha.id,
					exact: { [kharchaPeople.me.id]: "2000", [kharchaPeople.asha.id]: "2500" },
				}}
				onSave={() => undefined}
				onClose={() => undefined}
				people={Object.values(kharchaPeople)}
				amountMinor={684_000}
				currency="NPR"
				kind="expense"
				title="Dinner at Lakeside"
				place="Pokhara trip"
			/>
		),
	},
	play: async ({ canvasElement }) => {
		const step = within(await within(canvasElement.ownerDocument.body).findByTestId("kharcha-split-dialog"));
		await expect(step.getByTestId("kharcha-split-status")).toHaveAttribute("data-ok", "false");
		await expect(step.getByTestId("kharcha-split-give")).toBeVisible();
		await expect(step.getByTestId("kharcha-split-assigned")).toHaveTextContent(
			formatNumber(4500, { minimumFractionDigits: 2 }),
		);
	},
};

/** The receipt viewer: zoom, turn, the next receipt. */
export const Receipts: Story = {
	args: {
		children: (
			<ReceiptViewer
				receipts={[...sampleKharchaDetail.receipts, ...sampleKharchaDraft.receipts]}
				start={0}
				onClose={() => undefined}
			/>
		),
	},
	play: async ({ canvasElement, userEvent }) => {
		const viewer = await within(canvasElement.ownerDocument.body).findByTestId("kharcha-receipt-viewer");
		await userEvent.click(within(viewer).getByRole("button", { name: m.kharcha_receipt_next() }));
		await expect(viewer).toHaveTextContent(formatNumber(2));
	},
};

/** Spend: this month, newest first, the caller's share on each line, fix badges, the total. */
export const Spend: Story = {
	args: { children: <SpendView search={spendSearch} /> },
	play: async ({ canvas }) => {
		await waitFor(() =>
			expect(canvas.getAllByTestId("kharcha-spend-row")).toHaveLength(sampleKharchaSpend.items.length),
		);
		await expect(canvas.getByTestId("kharcha-spend-total")).toBeVisible();
	},
};

/** Settings: the categories, with their colours, order and the archived one. */
export const Settings: Story = {
	parameters: { app: { session: sampleKharchaSession, route: "/app/kharcha/settings/categories" } },
	args: { children: <SettingsView tab="categories" /> },
	play: async ({ canvas }) => {
		await waitFor(() => expect(canvas.getAllByTestId("kharcha-settings-item").length).toBeGreaterThan(3));
		await expect(canvas.getByText(m.kharcha_settings_archived())).toBeVisible();
	},
};

/** Home's to-dos: a receipt waiting for its details, and a possible duplicate. */
export const HomeTodos: Story = {
	parameters: { app: { session: sampleKharchaSession, route: "/app/kharcha/home" } },
	args: { children: <KharchaHome /> },
	beforeEach: () => {
		const [first] = sampleKharchaSpend.items;
		getKharchaHome.mockResolvedValue({
			...sampleKharchaHome,
			todos: [
				{ kind: "receipt", draft: sampleKharchaDraft },
				...(first?.source === "expense"
					? [
							{
								kind: "duplicate" as const,
								expense: first,
								of: sampleKharchaDetail.duplicates[0] ?? { id: "x", title: "", spentOn: "2026-11-10" },
							},
						]
					: []),
			],
		});
	},
	play: async ({ canvas }) => {
		await expect(await canvas.findByTestId("kharcha-todo-receipt")).toBeVisible();
		await expect(canvas.getByTestId("kharcha-todo-duplicate")).toBeVisible();
	},
};
