import { formOptions, useStore } from "@tanstack/react-form";
import { z } from "zod";
import { useCrudForm } from "@/components/crud/use-crud-form";
import { FormDialog } from "@/components/dialogs/form-dialog";
import { formValidators, useAppForm } from "@/components/forms";
import { CURRENCIES, currencyLabel, toMajor, toMinor } from "@/lib/i18n/currency";
import { formatMonthYear } from "@/lib/i18n/intl";
import { isoDate } from "@/lib/validation";
import { m } from "@/paraglide/messages";
import { kharchaKeys } from "../../keys";
import { type BudgetFormInput, kharchaMutations } from "../../queries";
import { useKharchaUserId } from "../../shell/hooks/use-kharcha-actions";
import type { BudgetView, CategoryView } from "../../types";
import { budgetName, PERIOD_LABELS } from "../labels";
import { BUDGET_PERIODS, type BudgetPeriod, periodOf } from "../lib/period";

/**
 * A budget's form (Task 94, lazy): new (a category or everything, a currency, a period, its
 * amount and its first day) or an existing one's amount and first day, and for a monthly
 * one, this month's own amount (empty: the budget's amount). Each save answers with all the
 * caller's budgets. It saves through the form hook (`useCrudForm`): a stale edit offers Reload.
 */

const EVERYTHING = "*";

const positive = z
	.number({ error: () => m.kharcha_error_amount() })
	.positive({ error: () => m.kharcha_error_amount() });

const schema = z.object({
	categoryId: z.string(),
	currency: z.enum(CURRENCIES),
	period: z.enum(BUDGET_PERIODS),
	amount: positive,
	startsOn: isoDate(),
	// Empty is the budget's amount; nothing this month is a budget's delete, not an amount of 0.
	monthAmount: positive.optional(),
});
type Values = z.input<typeof schema>;

type Props = {
	/** Editing this one; else a new budget. */
	budget?: BudgetView | undefined;
	categories: ReadonlyArray<CategoryView>;
	currencies: ReadonlyArray<string>;
	homeCurrency: string;
	today: string;
	onSaved: (budgets: BudgetView[]) => void;
	onClose: () => void;
};

export default function BudgetDialog({ budget, categories, currencies, homeCurrency, today, onSaved, onClose }: Props) {
	const userId = useKharchaUserId();
	const month = today.slice(0, 7);
	const own = budget?.months.find((each) => each.month === month);
	// One save (decision 0360): the amount and this month's own amount together, so a refused month saves nothing.
	const crud = useCrudForm({
		item: budget ? { id: budget.id, updatedAt: String(budget.version) } : undefined,
		toInput: (value: Values): BudgetFormInput => {
			const amountMinor = toMinor(value.amount, value.currency);
			const monthMinor = value.monthAmount === undefined ? null : toMinor(value.monthAmount, value.currency);
			const monthChanged = budget?.period === "month" && monthMinor !== (own?.amountMinor ?? null);
			return {
				categoryId: value.categoryId === EVERYTHING ? null : value.categoryId,
				currency: value.currency,
				period: value.period,
				amountMinor,
				startsOn: value.startsOn,
				...(monthChanged ? { month: { month, amountMinor: monthMinor } } : {}),
			};
		},
		create: kharchaMutations.createBudget(),
		update: kharchaMutations.updateBudget(),
		invalidate: [],
		reload: kharchaKeys.budgets(userId),
		messages: { created: () => m.kharcha_budget_saved(), saved: () => m.kharcha_budget_saved() },
		onSaved: (saved) => {
			onSaved(saved);
			onClose();
		},
	});
	// A home currency the admin no longer offers isn't a choice: the first one offered is.
	const offered = currencies.includes(homeCurrency) ? homeCurrency : (currencies[0] ?? homeCurrency);
	const form = useAppForm({
		...formOptions({
			defaultValues: {
				categoryId: budget?.category?.id ?? EVERYTHING,
				currency: (budget?.currency ?? offered) as (typeof CURRENCIES)[number],
				period: (budget?.period ?? "month") as BudgetPeriod,
				amount: budget ? toMajor(budget.amountMinor, budget.currency) : (undefined as unknown as number),
				startsOn: budget?.startsOn ?? periodOf("month", today).start,
				monthAmount: own && budget ? toMajor(own.amountMinor, budget.currency) : undefined,
			} as Values,
			validators: formValidators(schema),
		}),
		...crud.formProps,
	});
	const currency = useStore(form.store, (state) => state.values.currency);
	return (
		<form.AppForm>
			<FormDialog
				title={budget ? m.kharcha_budget_edit({ name: budgetName(budget) }) : m.kharcha_budget_new()}
				description={m.kharcha_budget_description()}
				submitLabel={m.kharcha_settings_save()}
				onClose={onClose}
				stale={crud.stale}
				className="sm:max-w-lg"
				data-testid="kharcha-budget-dialog"
			>
				{budget ? null : (
					<>
						<form.AppField name="categoryId">
							{(field) => (
								<field.SelectField
									label={m.kharcha_field_category()}
									options={[
										{ value: EVERYTHING, label: m.kharcha_budget_everything() },
										...categories
											.filter((category) => !category.archived)
											.map((category) => ({ value: category.id, label: category.name })),
									]}
								/>
							)}
						</form.AppField>
						<div className="grid gap-4 sm:grid-cols-2">
							<form.AppField name="period">
								{(field) => (
									<field.SelectField
										label={m.kharcha_budget_period()}
										options={BUDGET_PERIODS.map((value) => ({ value, label: PERIOD_LABELS[value]() }))}
									/>
								)}
							</form.AppField>
							<form.AppField name="currency">
								{(field) => (
									<field.SelectField
										label={m.kharcha_field_currency()}
										options={currencies.map((code) => ({ value: code, label: currencyLabel(code) }))}
									/>
								)}
							</form.AppField>
						</div>
					</>
				)}
				<div className="grid gap-4 sm:grid-cols-2">
					<form.AppField name="amount">
						{(field) => <field.CurrencyField label={m.kharcha_budget_amount()} currency={currency} />}
					</form.AppField>
					<form.AppField name="startsOn">
						{(field) => <field.DateField label={m.kharcha_budget_starts()} />}
					</form.AppField>
				</div>
				{budget?.period === "month" ? (
					<form.AppField name="monthAmount">
						{(field) => (
							<field.CurrencyField
								label={m.kharcha_budget_month_amount({
									month: formatMonthYear(new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, 15)),
								})}
								description={m.kharcha_budget_month_help()}
								optional
								currency={currency}
							/>
						)}
					</form.AppField>
				) : null}
			</FormDialog>
		</form.AppForm>
	);
}
