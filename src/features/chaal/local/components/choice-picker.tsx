import { ChevronDownIcon } from "lucide-react";
import { type ReactNode, useId } from "react";
import { m } from "@/paraglide/messages";

/**
 * One choice from a few (the play hub's level, side, clock and layout): native radios in a
 * fieldset, drawn as a ruled row of cells, the chosen one in ink. Arrow keys move along it
 * as radios do, and it reads as a group with its legend.
 */
/** Literal classes, so Tailwind finds them. */
const SPANS: Readonly<Record<number, string>> = {
	2: "max-sm:col-span-2",
	3: "max-sm:col-span-3",
	4: "max-sm:col-span-4",
};

export function Choice<T extends string>({
	legend,
	value,
	options,
	onChange,
	name,
	testId,
	columns,
}: {
	legend: string;
	value: T;
	options: ReadonlyArray<{ value: T; label: string; hint?: string }>;
	onChange: (value: T) => void;
	name: string;
	testId?: string;
	/** Cells per row on a phone; all in one row from `sm`. */
	columns?: 2 | 3 | 4;
}) {
	const id = useId();
	const perRow = columns ?? 4;
	const grid = perRow === 2 ? "grid-cols-2" : perRow === 3 ? "grid-cols-3" : "grid-cols-4";
	// On a phone the last cell takes what its row has left: an empty cell would show the ink behind (Task 85).
	const left = options.length % perRow === 0 ? 0 : perRow - (options.length % perRow);
	const lastSpan = left === 0 ? "" : (SPANS[left + 1] ?? "");
	return (
		<fieldset className="flex min-w-0 flex-col gap-1.5" data-testid={testId}>
			<legend className="mb-1.5 font-medium text-sm">{legend}</legend>
			<div
				className={`grid ${grid} gap-px border border-ch-ink bg-ch-ink sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none`}
			>
				{options.map((option, index) => {
					const inputId = `${id}-${option.value}`;
					return (
						<label
							key={option.value}
							htmlFor={inputId}
							className={`relative flex min-h-11 cursor-pointer flex-col items-center justify-center bg-ch-ground px-2 py-1.5 text-center text-sm has-checked:bg-ch-ink has-checked:text-ch-on-ink has-focus-visible:z-10 has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50 ${index === options.length - 1 ? lastSpan : ""}`}
						>
							<input
								id={inputId}
								type="radio"
								name={name}
								value={option.value}
								checked={value === option.value}
								onChange={() => onChange(option.value)}
								className="sr-only"
							/>
							<span className="ch-figures font-semibold">{option.label}</span>
							{option.hint ? <span className="text-xs opacity-75">{option.hint}</span> : null}
						</label>
					);
				})}
			</div>
		</fieldset>
	);
}

/**
 * A setup's choices folded under the line that says them (the play hub, Task 119a): Start
 * beside it plays with them in one tap, Change opens the choices. A native `<details>`, so
 * it opens without JavaScript and reads as a disclosure.
 */
export function ChoicesDisclosure({
	summary,
	children,
	testId,
}: {
	summary: string;
	children: ReactNode;
	testId: string;
}) {
	return (
		<details className="group min-w-0 flex-1" data-testid={testId}>
			<summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
				<span className="ch-figures font-semibold" data-testid={`${testId}-summary`}>
					{summary}
				</span>
				<span className="inline-flex items-center gap-1 text-ch-muted text-sm underline underline-offset-4 group-open:no-underline">
					{m.chaal_play_change()}
					<ChevronDownIcon
						aria-hidden
						className="size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none"
					/>
				</span>
			</summary>
			<div className="flex flex-col gap-5 pt-3">{children}</div>
		</details>
	);
}
