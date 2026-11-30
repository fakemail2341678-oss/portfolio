import type { LucideIcon } from "lucide-react";
import { type ReactNode, useId } from "react";
import type { ConfirmOptions } from "@/components/dialogs/confirm";
import { useConfirm } from "@/components/dialogs/use-confirm";
import { FormCard } from "@/components/page/form-layout";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

/*
 * The cards a product's admin settings page shares beside its form (decision 0313): a switch
 * that changes the whole product at once (Marquee's playback, Chaal's maintenance) and an action
 * that is run, not saved (a cache purge). The page decides who may use them (`useCan`); the
 * server checks again.
 */

const ALARMS = {
	destructive: { card: "border-destructive/40 bg-destructive/5", icon: "text-destructive" },
	warning: { card: "border-warning/40 bg-warning-subtle", icon: "text-warning" },
} as const;

/**
 * A switch with its state's title and hint, coloured by `alarm` while the product is in the
 * state that needs attention (playback off, maintenance on). `data-state` says on or off.
 */
export function SwitchCard({
	icon: Icon,
	title,
	hint,
	label,
	checked,
	disabled,
	onCheckedChange,
	alarm,
	className,
	"data-testid": testId,
	switchTestId,
}: {
	icon: LucideIcon;
	/** The state's name, as the card's heading. */
	title: string;
	hint: string;
	/** The switch's accessible name. */
	label: string;
	checked: boolean;
	disabled: boolean;
	onCheckedChange: (checked: boolean) => void;
	alarm?: keyof typeof ALARMS;
	className?: string;
	"data-testid"?: string;
	switchTestId?: string;
}) {
	const id = useId();
	return (
		<section
			aria-labelledby={`${id}-label`}
			className={cn("flex items-start gap-4 rounded-lg border p-4", alarm ? ALARMS[alarm].card : "bg-card", className)}
			data-testid={testId}
			data-state={checked ? "on" : "off"}
		>
			<Icon
				aria-hidden
				className={cn("mt-0.5 size-5 shrink-0", alarm ? ALARMS[alarm].icon : "text-muted-foreground")}
			/>
			<div className="min-w-0 flex-1">
				<h2 id={`${id}-label`} className="font-medium">
					{title}
				</h2>
				<p id={`${id}-hint`} className="text-muted-foreground text-sm">
					{hint}
				</p>
			</div>
			<Switch
				checked={checked}
				disabled={disabled}
				onCheckedChange={onCheckedChange}
				aria-label={label}
				aria-describedby={`${id}-hint`}
				data-testid={switchTestId}
			/>
		</section>
	);
}

/**
 * A card with one action that asks first (`confirm`), then runs, and a line of its state
 * beside the button (a cache's epoch). Without `action` (no permission) only the state shows.
 */
export function ActionCard({
	title,
	description,
	action,
	status,
}: {
	title: string;
	description: string;
	action?: {
		label: string;
		icon: LucideIcon;
		confirm: ConfirmOptions;
		onRun: () => void;
		pending: boolean;
		"data-testid"?: string;
	};
	status: ReactNode;
}) {
	const confirm = useConfirm();
	const run = async () => {
		if (action && (await confirm(action.confirm))) action.onRun();
	};
	return (
		<FormCard title={title} description={description}>
			<div className="flex flex-wrap items-center gap-4">
				{action ? (
					<Button
						variant="outline"
						onClick={() => void run()}
						disabled={action.pending}
						data-testid={action["data-testid"]}
					>
						<action.icon aria-hidden />
						{action.label}
					</Button>
				) : null}
				{status}
			</div>
		</FormCard>
	);
}
