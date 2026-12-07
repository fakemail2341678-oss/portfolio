import type { Meta, StoryObj } from "@storybook/react-vite";
import { toast } from "sonner";
import { expect, fn, waitFor, within } from "storybook/test";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { m } from "@/paraglide/messages";
import { undoToast } from "./undo-toast";

const onUndo = fn();
const onRetry = fn();

/**
 * The kit's toasts, one of each kind (decision 0310): a done write says so briefly, an
 * undoable change offers Undo, a refusal says why, a write that failed for good offers
 * Retry and Discard and stays until answered (useCrudMutation shows the last two).
 */
function ToastKinds() {
	return (
		<div className="flex flex-wrap gap-2">
			<Button variant="outline" onClick={() => toast.success("Saved.")}>
				Done
			</Button>
			<Button variant="outline" onClick={() => undoToast("“Momo Kitchen” deleted.", onUndo)}>
				Undoable
			</Button>
			<Button variant="outline" onClick={() => toast.error(m.common_toast_failed(), { description: "Name taken." })}>
				Refused
			</Button>
			<Button
				variant="outline"
				onClick={() =>
					toast.error(m.crud_write_failed_title(), {
						description: "The network is down.",
						duration: Number.POSITIVE_INFINITY,
						action: { label: m.crud_write_retry(), onClick: onRetry },
						cancel: { label: m.crud_write_discard(), onClick: () => undefined },
					})
				}
			>
				Failed
			</Button>
			<Toaster />
		</div>
	);
}

const meta = { title: "Feedback/Toasts", component: ToastKinds } satisfies Meta<typeof ToastKinds>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Undo takes the change back (and a held delete is never sent). */
export const Undoable: Story = {
	play: async ({ canvas, userEvent }) => {
		toast.dismiss();
		await userEvent.click(canvas.getByRole("button", { name: "Undoable" }));
		const undo = await canvas.findByRole("button", { name: m.crud_undo() });
		await userEvent.click(undo);
		await expect(onUndo).toHaveBeenCalledOnce();
	},
};

/** A write that failed for good: Retry and Discard, until one is chosen. */
export const Failed: Story = {
	play: async ({ canvas, userEvent }) => {
		toast.dismiss();
		await userEvent.click(canvas.getByRole("button", { name: "Failed" }));
		const toastList = within(await canvas.findByRole("list"));
		await expect(await toastList.findByRole("button", { name: m.crud_write_discard() })).toBeInTheDocument();
		await userEvent.click(toastList.getByRole("button", { name: m.crud_write_retry() }));
		await waitFor(() => expect(onRetry).toHaveBeenCalledOnce());
		toast.dismiss();
	},
};

/** A refusal says why. */
export const Refused: Story = {
	play: async ({ canvas, userEvent }) => {
		toast.dismiss();
		await userEvent.click(canvas.getByRole("button", { name: "Refused" }));
		await expect(await canvas.findByText("Name taken.")).toBeInTheDocument();
	},
};
