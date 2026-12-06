// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SplitDialog from "@/features/kharcha/expenses/components/split-dialog";
import { newDraft, type SplitDraft } from "@/features/kharcha/expenses/lib/split-model";
import type { KharchaPerson } from "@/features/kharcha/types";
import { formatMoney } from "@/lib/i18n/currency";
import { m } from "@/paraglide/messages";
import { announced, inLocale, LOCALES, listen, spoken } from "../../utils/screen-reader";

/**
 * What a screen reader says in Kharcha's split step (G44): the dialog by the expense, each person's
 * field ("Your amount" for the one signed in), and the status region saying what is left or the
 * split's sentence after each change, without the button beside it. The functions modules are
 * replaced: they import server code only Start's compiler strips.
 */
vi.mock("@/functions/kharcha/threads", () => ({}));
vi.mock("@/functions/kharcha/budgets", () => ({}));
vi.mock("@/functions/kharcha/conversations", () => ({}));
vi.mock("@/functions/kharcha/expenses", () => ({}));
vi.mock("@/functions/kharcha/friends", () => ({}));
vi.mock("@/functions/kharcha/groups", () => ({}));
vi.mock("@/functions/kharcha/insights", () => ({}));
vi.mock("@/functions/kharcha/invites", () => ({}));
vi.mock("@/functions/kharcha/join", () => ({}));
vi.mock("@/functions/kharcha/lists", () => ({}));
vi.mock("@/functions/kharcha/me", () => ({}));
vi.mock("@/functions/kharcha/payments", () => ({}));
vi.mock("@/functions/kharcha/receipts", () => ({}));
vi.mock("@/functions/kharcha/recurring", () => ({}));
vi.mock("@/functions/kharcha/settle", () => ({}));
vi.mock("@/functions/kharcha/spend", () => ({}));

const person = (id: string, name: string, isMe = false): KharchaPerson => ({
	id,
	name,
	color: "teal",
	isMe,
	hasAccount: true,
});
const people = [person("me", "Maya", true), person("asha", "Asha"), person("sita", "Sita")];

function setup(draft: SplitDraft = newDraft(["me", "asha", "sita"], "me", "exact")) {
	const onSave = vi.fn();
	const onClose = vi.fn();
	const user = userEvent.setup();
	render(
		<SplitDialog
			draft={draft}
			onSave={onSave}
			onClose={onClose}
			people={people}
			amountMinor={300_000}
			currency="NPR"
			kind="expense"
			title="Boat"
			place="Pokhara trip"
		/>,
	);
	return { onSave, onClose, user };
}

describe.each(LOCALES)("the split, read aloud (%s)", (locale) => {
	beforeEach(() => inLocale(locale));

	it("names the step and each field, and says what is left after each change", async () => {
		const reader = await listen();
		const { user } = setup();
		await screen.findByRole("dialog");
		const money = (minor: number) => spoken(formatMoney(minor, "NPR"));

		const opened = await reader.said();
		expect(opened).toContainEqual(
			expect.stringMatching(new RegExp(`^dialog, ${m.kharcha_split_step_title({ title: "Boat" })}, `)),
		);
		const read = await reader.readAll();
		expect(read).toEqual(
			expect.arrayContaining([
				`textbox, ${m.kharcha_split_amount_label_you()}`,
				`textbox, ${m.kharcha_split_amount_label({ name: "Asha" })}`,
				`radio, ${m.kharcha_split_method_percent()}, not checked, key shortcuts 3 Alt+3, position 3, set size 7`,
				`button, ${m.kharcha_split_give_to({ name: "Sita" })}`,
			]),
		);

		// Each keystroke updates what is left; the region says the amount, not the button beside it.
		const amounts = screen.getAllByTestId("kharcha-split-exact");
		await user.type(amounts[0] as HTMLElement, "1000");
		const typed = await reader.said();
		expect(typed).toContain(`textbox, ${m.kharcha_split_amount_label_you()}`);
		expect(announced(typed).at(-1)).toBe(spoken(m.kharcha_split_left({ amount: money(200_000) })));

		// The rest filled in, the region says the split as a sentence, once.
		await user.keyboard("{ArrowDown}=");
		const sentence = spoken(
			m.kharcha_split_sentence({
				parts: [
					m.kharcha_split_you_paid({ amount: money(300_000) }),
					m.kharcha_split_owes_you({ name: "Asha", amount: money(200_000) }),
				].join(m.kharcha_split_join()),
			}),
		);
		expect(announced(await reader.said())).toEqual([sentence]);

		// A method that does not add up says why.
		await user.keyboard("{Alt>}3{/Alt}");
		expect(announced(await reader.said())).toEqual([m.kharcha_split_percent()]);
	});
});
