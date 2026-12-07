// @vitest-environment jsdom

import { screen, within } from "@testing-library/react";
import { PowerIcon, RefreshCwIcon } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import { ActionCard, SwitchCard } from "@/components/page/setting-cards";
import { renderInRouter } from "../../utils/render-in-router";

/** The cards of a product's admin settings (decision 0313): Marquee's playback, Chaal's maintenance, a cache purge. */
describe("SwitchCard", () => {
	const card = (props: { checked: boolean; disabled?: boolean; alarm?: "destructive" | "warning" }) => (
		<SwitchCard
			icon={PowerIcon}
			title={props.checked ? "Playback is on" : "Playback is off"}
			hint="Players load everywhere."
			label="Playback"
			checked={props.checked}
			disabled={props.disabled ?? false}
			onCheckedChange={onChange}
			alarm={props.alarm}
			data-testid="card"
			switchTestId="switch"
		/>
	);
	const onChange = vi.fn();

	it("names itself by its state, describes the switch with the hint and says on or off", async () => {
		const { user } = await renderInRouter(card({ checked: true }));
		const region = screen.getByRole("region", { name: "Playback is on" });
		expect(region).toHaveAttribute("data-state", "on");
		expect(region).toHaveClass("bg-card");
		const toggle = within(region).getByRole("switch", { name: "Playback" });
		expect(toggle).toHaveAccessibleDescription("Players load everywhere.");
		await user.click(toggle);
		expect(onChange).toHaveBeenCalledWith(false);
	});

	it("takes the alarm's colours, and cannot be flipped while disabled", async () => {
		onChange.mockClear();
		const { user } = await renderInRouter(card({ checked: false, disabled: true, alarm: "destructive" }));
		const region = screen.getByTestId("card");
		expect(region).toHaveAttribute("data-state", "off");
		expect(region).toHaveClass("border-destructive/40");
		await user.click(screen.getByTestId("switch"));
		expect(onChange).not.toHaveBeenCalled();
	});
});

describe("ActionCard", () => {
	const action = (onRun: () => void) => ({
		label: "Purge the cache",
		icon: RefreshCwIcon,
		confirm: { title: "Purge?", description: "Every answer is read again.", confirmLabel: "Purge" },
		onRun,
		pending: false,
		"data-testid": "purge",
	});

	it("asks first, runs only when confirmed, and shows its state beside the button", async () => {
		const onRun = vi.fn();
		const { user } = await renderInRouter(
			<ActionCard title="Cache" description="TMDB answers" action={action(onRun)} status={<p>Epoch 3</p>} />,
		);
		expect(screen.getByText("Epoch 3")).toBeInTheDocument();
		await user.click(screen.getByTestId("purge"));
		await user.click(await screen.findByRole("button", { name: "Cancel" }));
		expect(onRun).not.toHaveBeenCalled();
		await user.click(screen.getByTestId("purge"));
		await user.click(await screen.findByRole("button", { name: "Purge" }));
		expect(onRun).toHaveBeenCalledOnce();
	});

	it("shows only the state to who may not run it", async () => {
		await renderInRouter(<ActionCard title="Cache" description="TMDB answers" status={<p>Epoch 3</p>} />);
		expect(screen.queryByRole("button")).toBeNull();
		expect(screen.getByText("Epoch 3")).toBeInTheDocument();
	});
});
