import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

/** A setup's Start: large, off while its call runs. */
export function StartButton({
	onClick,
	busy,
	label,
	testId,
	icon,
}: {
	onClick: () => void;
	busy: boolean;
	label: string;
	testId: string;
	icon: ReactNode;
}) {
	return (
		<Button
			type="button"
			onClick={onClick}
			disabled={busy}
			size="lg"
			className="ch-press shrink-0 self-start px-6"
			data-testid={testId}
		>
			{icon}
			{label}
		</Button>
	);
}
