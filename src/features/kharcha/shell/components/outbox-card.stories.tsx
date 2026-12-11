import type { Meta, StoryObj } from "@storybook/react-vite";
import { onlineManager } from "@tanstack/react-query";
import { expect, waitFor, within } from "storybook/test";
import { ConfirmProvider } from "@/components/dialogs/confirm";
import { clearOutbox, createOutbox } from "@/lib/crud/outbox";
import { m } from "@/paraglide/messages";
import { sampleKharchaSession } from "../../../../../.storybook/mocks/kharcha";
import { withKharcha } from "../../../../../.storybook/mocks/kharcha-section";
import { KHARCHA_KEPT } from "../../lib/outbox";
import { OutboxCard } from "./outbox-card";

const USER = sampleKharchaSession.user.id;

/** The card over the shell's corner, with the confirm dialog its Discard asks through. */
function Card() {
	return (
		<ConfirmProvider>
			<OutboxCard userId={USER} />
		</ConfirmProvider>
	);
}

const meta = {
	title: "Kharcha/Outbox card",
	component: Card,
	decorators: [withKharcha],
	parameters: {
		layout: "fullscreen",
		app: { session: sampleKharchaSession, route: "/app/kharcha/home" },
	},
	// Offline, with an expense and a payment left by a page that closed before sending them
	// (written with no lock, as a closed tab leaves them).
	beforeEach: async () => {
		await clearOutbox();
		onlineManager.setOnline(false);
		const left = createOutbox({ idb: indexedDB, locks: null, channel: () => null });
		await left.keep(KHARCHA_KEPT.expense, USER, {
			id: "0193b6a0-0000-7000-8000-000000000001",
			kind: "expense",
			title: "Momo at Thamel",
			amountMinor: 45000,
			currency: "NPR",
		});
		await left.keep(KHARCHA_KEPT.payment, USER, {
			id: "0193b6a0-0000-7000-8000-000000000002",
			amountMinor: 120000,
			currency: "NPR",
		});
		return async () => {
			onlineManager.setOnline(true);
			await clearOutbox();
		};
	},
} satisfies Meta<typeof Card>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Offline: both wait on this device, each with Discard; discarding one asks first. */
export const Offline: Story = {
	play: async ({ canvas, canvasElement, userEvent }) => {
		const card = await canvas.findByTestId("kharcha-outbox");
		await expect(card).toHaveTextContent(m.kharcha_outbox_offline());
		const items = await within(card).findAllByTestId("kharcha-outbox-item");
		await expect(items).toHaveLength(2);
		await expect(items[0]).toHaveTextContent("Momo at Thamel");
		await expect(items[1]).toHaveTextContent(m.kharcha_spend_type_payment());

		await userEvent.click(within(items[1] as HTMLElement).getByRole("button", { name: m.crud_write_discard() }));
		const body = within(canvasElement.ownerDocument.body);
		const dialog = await body.findByRole("alertdialog");
		await userEvent.click(within(dialog).getByRole("button", { name: m.crud_write_discard() }));
		await waitFor(() => expect(within(card).getAllByTestId("kharcha-outbox-item")).toHaveLength(1));
	},
};
