import { useId } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** A number typed as text (Devanagari digits read), the currency's symbol inside it: the core says what is wrong with it. */
export function SplitNumberInput({
	label,
	visibleLabel = false,
	prefix,
	suffix,
	value,
	onChange,
	allowNegative = false,
	field,
	person,
	testId,
}: {
	label: string;
	visibleLabel?: boolean;
	prefix?: string | undefined;
	suffix?: string | undefined;
	value: string;
	onChange: (value: string) => void;
	allowNegative?: boolean;
	/** The step's keys: the fields ↑ and ↓ go between, and whose = gives the rest. */
	field?: string;
	person?: string;
	testId: string;
}) {
	const id = useId();
	return (
		<span className="flex flex-col gap-1">
			<label htmlFor={id} className={cn("text-caption", !visibleLabel && "sr-only")}>
				{label}
			</label>
			<span className="relative flex items-center gap-1.5">
				{prefix ? (
					<span className="pointer-events-none absolute start-3 text-caption text-kh-muted" aria-hidden>
						{prefix}
					</span>
				) : null}
				<Input
					id={id}
					value={value}
					onChange={(event) => onChange(event.target.value)}
					inputMode={allowNegative ? "text" : "decimal"}
					autoComplete="off"
					className={cn("kh-figures h-10 text-end font-semibold", prefix ? "w-32 ps-10 sm:w-36" : "w-24")}
					data-split-field={field}
					data-split-person={person}
					data-testid={testId}
				/>
				{suffix ? (
					<span className="text-caption text-kh-muted" aria-hidden>
						{suffix}
					</span>
				) : null}
			</span>
		</span>
	);
}
