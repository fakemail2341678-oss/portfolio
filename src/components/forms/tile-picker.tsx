import type { ReactNode } from "react";

/**
 * One choice of a few as a row of tiles, each with a small preview above its label: native
 * radios in a fieldset, so arrow keys, forms and screen readers behave as usual. For a
 * preference that applies at once (the appearance page's presets, the account page's text
 * size and motion): `onChange` runs on every pick, there is no submit.
 */
export function TilePicker<T extends string>({
	legend,
	description,
	name,
	options,
	value,
	onChange,
	label,
	preview,
}: {
	legend: string;
	/** A line under the legend, read with the group. */
	description?: string | undefined;
	/** The radios' name, and the tiles' test ids (`<name>-<option>`). */
	name: string;
	options: ReadonlyArray<T>;
	value: T;
	onChange: (value: T) => void;
	label: (option: T) => string;
	preview: (option: T) => ReactNode;
}) {
	const descriptionId = description ? `${name}-description` : undefined;
	return (
		<fieldset className="flex flex-col gap-3" aria-describedby={descriptionId}>
			<legend className={description ? "mb-1 text-heading" : "mb-3 text-heading"}>{legend}</legend>
			{description ? (
				<p id={descriptionId} className="max-w-prose text-body text-muted-foreground">
					{description}
				</p>
			) : null}
			<div className="flex flex-wrap gap-2">
				{options.map((option) => (
					<label
						key={option}
						className="flex min-w-28 cursor-pointer flex-col items-start gap-3 rounded-lg border bg-card p-3 text-body shadow-xs transition-colors hover:bg-accent has-checked:border-primary has-checked:bg-accent-subtle has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50"
						data-testid={`${name}-${option}`}
					>
						<span className="flex h-6 items-center">{preview(option)}</span>
						<span className="flex items-center gap-2">
							<input
								type="radio"
								name={name}
								value={option}
								checked={value === option}
								onChange={() => onChange(option)}
								className="size-3.5 accent-primary outline-none"
							/>
							{label(option)}
						</span>
					</label>
				))}
			</div>
		</fieldset>
	);
}
