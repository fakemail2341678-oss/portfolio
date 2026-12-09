import { useState } from "react";
import { Input } from "@/components/ui/input";
import { m } from "@/paraglide/messages";
import { estimateInput } from "../../time/lib/duration";
import type { TaskDetail } from "../../types";
import { estimateOf } from "../lib/fields";

/** The estimate as a duration ("4h", "1h 30m", "1:30"), saved when the field is left; empty clears it. */
export function EstimateField({
	task,
	editable,
	id,
	onChange,
}: {
	task: TaskDetail;
	editable: boolean;
	id: string;
	onChange: (minutes: number | null) => void;
}) {
	const [invalid, setInvalid] = useState(false);
	const commit = (raw: string) => {
		const minutes = estimateOf(raw);
		setInvalid(minutes === undefined);
		if (minutes !== undefined && minutes !== task.estimateMinutes) onChange(minutes);
	};
	return (
		<div className="flex flex-col gap-1.5">
			<label htmlFor={id} className="text-caption font-medium text-muted-foreground">
				{m.taskline_field_estimate()}
			</label>
			<Input
				id={id}
				key={`estimate:${task.estimateMinutes ?? ""}`}
				defaultValue={estimateInput(task.estimateMinutes)}
				placeholder={m.taskline_time_duration_placeholder()}
				autoComplete="off"
				disabled={!editable}
				aria-invalid={invalid || undefined}
				aria-describedby={invalid ? `${id}-error` : undefined}
				onBlur={(event) => commit(event.target.value)}
				// keys: Enter saves the field, its own key
				onKeyDown={(event) => {
					if (event.key === "Enter") {
						event.preventDefault();
						commit(event.currentTarget.value);
					}
				}}
				data-testid="task-estimate"
			/>
			{invalid ? (
				<p id={`${id}-error`} className="text-caption text-danger">
					{m.taskline_time_error_duration()}
				</p>
			) : null}
		</div>
	);
}
