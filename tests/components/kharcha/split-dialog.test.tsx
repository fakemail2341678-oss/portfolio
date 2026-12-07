// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import SplitDialog from "@/features/kharcha/expenses/components/split-dialog";
import { newDraft, type SplitDraft } from "@/features/kharcha/expenses/lib/split-model";
import type { KharchaPerson } from "@/features/kharcha/types";

/**
 * The split as its own step (Task 115a): the remainder hatched with "Give it to", the step's
 * keys (↓ to the next person, = for the rest, a method by its number, Ctrl Enter to save),
 * and Cancel dropping what was changed. The functions modules are replaced: they import
 * server code only Start's compiler strips.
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

const amounts = () => screen.getAllByTestId("kharcha-split-exact");
const status = () => screen.getByTestId("kharcha-split-status");

describe("SplitDialog", () => {
	it("names the expense, who paid and the group, and gives the rest to the last row", async () => {
		const { onSave, user } = setup();
		expect(screen.getByRole("heading", { name: "Split Boat" })).toBeInTheDocument();
		expect(screen.getByText("You paid NPR 3,000.00 · Pokhara trip")).toBeInTheDocument();
		await user.type(amounts()[0] as HTMLElement, "1000");
		expect(status()).toHaveTextContent("NPR 2,000.00 left to assign");
		expect(screen.getByTestId("kharcha-split-save")).toBeDisabled();
		await user.click(screen.getByRole("button", { name: "Give it to Sita" }));
		expect(amounts()[2]).toHaveValue("2000");
		expect(status()).toHaveAttribute("data-ok", "true");
		expect(screen.getByTestId("kharcha-split-assigned")).toHaveTextContent("Assigned NPR 3,000.00 of NPR 3,000.00");
		await user.click(screen.getByTestId("kharcha-split-save"));
		expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ exact: { me: "1000", sita: "2000" } }));
	});

	it("goes down the people with ↓, fills the rest with =, picks a method by number and saves with Ctrl Enter", async () => {
		const { onSave, user } = setup();
		await user.click(amounts()[0] as HTMLElement);
		await user.keyboard("1500{ArrowDown}");
		expect(amounts()[1]).toHaveFocus();
		await user.keyboard("=");
		expect(amounts()[1]).toHaveValue("1500");
		expect(status()).toHaveAttribute("data-ok", "true");

		await user.keyboard("{Alt>}3{/Alt}");
		expect(screen.getByRole("radio", { name: "Percent" })).toBeChecked();
		await user.keyboard("{Alt>}2{/Alt}");
		expect(screen.getByRole("radio", { name: "Amounts" })).toBeChecked();

		await user.keyboard("{Control>}{Enter}{/Control}");
		await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
		expect(onSave.mock.calls[0]?.[0]).toMatchObject({ method: "exact", exact: { me: "1500", asha: "1500" } });
	});

	it("drops what was changed on Cancel", async () => {
		const { onSave, onClose, user } = setup();
		await user.type(amounts()[0] as HTMLElement, "1000");
		await user.click(screen.getAllByRole("button", { name: "Cancel" }).at(-1) as HTMLElement);
		expect(onClose).toHaveBeenCalled();
		expect(onSave).not.toHaveBeenCalled();
	});
});
