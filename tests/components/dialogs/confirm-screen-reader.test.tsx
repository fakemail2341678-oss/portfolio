// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { ConfirmProvider } from "@/components/dialogs/confirm";
import { useConfirm } from "@/components/dialogs/use-confirm";
import { m } from "@/paraglide/messages";
import { inLocale, LOCALES, listen } from "../../utils/screen-reader";

/** What a screen reader says around the confirm dialog (G44): its name and text, its buttons, and the way back. */
function Asker() {
	const confirm = useConfirm();
	return (
		<button type="button" onClick={() => confirm({ title: "Delete it?", description: "Gone for good." })}>
			Ask
		</button>
	);
}

describe.each(LOCALES)("the confirm dialog, read aloud (%s)", (locale) => {
	beforeEach(() => inLocale(locale));

	it("is announced as an alert dialog with its question, and gives the focus back when it closes", async () => {
		const user = userEvent.setup();
		render(
			<ConfirmProvider>
				<Asker />
			</ConfirmProvider>,
		);
		const reader = await listen();
		await user.click(screen.getByRole("button", { name: "Ask" }));
		await screen.findByRole("alertdialog");

		// The focus lands on the safe answer, inside the dialog that names itself.
		const opened = await reader.said();
		expect(opened).toContain("alertdialog, Delete it?, Gone for good.");
		expect(opened).toContain(`button, ${m.common_cancel()}`);

		// Read through, the dialog is all there is: its heading, its text, both answers.
		const read = await reader.readAll();
		expect(read).toEqual(
			expect.arrayContaining([
				"heading, Delete it?, level 2",
				"Gone for good.",
				`button, ${m.common_cancel()}`,
				`button, ${m.common_confirm()}`,
			]),
		);
		expect(read).not.toContain("button, Ask");

		await user.keyboard("{Escape}");
		await waitFor(async () => expect(await reader.said()).toContain("button, Ask"));
	});
});
