import { PlusIcon, XIcon } from "lucide-react";
import { type SubmitEvent, useId } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { formatNumber } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { CHECKLIST_MAX, TASK_TITLE_MAX } from "../../schema";
import type { ChecklistItem, TaskDetail } from "../../types";
import { changeItem } from "../lib/fields";

/** The checklist: tick, rename (on leaving the field) or remove an item; add one. */
export function ChecklistEditor({
	task,
	editable,
	onChange,
	heading: Heading,
}: {
	task: TaskDetail;
	editable: boolean;
	onChange: (items: ChecklistItem[]) => void;
	heading: "h2" | "h3";
}) {
	const headingId = useId();
	const items = task.checklistItems;
	const update = (id: string, change: Partial<ChecklistItem>) => onChange(changeItem(items, id, change));
	const add = (event: SubmitEvent<HTMLFormElement>) => {
		event.preventDefault();
		const form = event.currentTarget;
		const text = String(new FormData(form).get("item") ?? "").trim();
		if (!text) return;
		onChange([...items, { id: crypto.randomUUID(), text, done: false }]);
		form.reset();
	};
	const done = items.filter((item) => item.done).length;
	return (
		<section aria-labelledby={headingId} className="flex flex-col gap-2" data-testid="task-checklist">
			<Heading id={headingId} className="flex items-center gap-2 font-medium text-body">
				{m.taskline_checklist()}
				{items.length > 0 ? (
					<span className="text-caption text-muted-foreground tabular-nums">
						{m.taskline_checklist_progress({ done: formatNumber(done), total: formatNumber(items.length) })}
					</span>
				) : null}
			</Heading>
			{items.length > 0 ? (
				<ul className="flex flex-col gap-1.5">
					{items.map((item, index) => (
						<li key={item.id} className="flex items-center gap-2">
							<Checkbox
								checked={item.done}
								disabled={!editable}
								onCheckedChange={(checked) => update(item.id, { done: checked === true })}
								aria-label={m.taskline_checklist_done({ item: item.text || formatNumber(index + 1) })}
							/>
							{editable ? (
								<>
									<Input
										defaultValue={item.text}
										key={item.text}
										maxLength={TASK_TITLE_MAX}
										aria-label={m.taskline_checklist_item({ position: formatNumber(index + 1) })}
										autoComplete="off"
										onBlur={(event) => {
											const text = event.target.value.trim();
											if (text && text !== item.text) update(item.id, { text });
										}}
									/>
									<Button
										type="button"
										variant="ghost"
										size="icon"
										onClick={() => onChange(items.filter((each) => each.id !== item.id))}
									>
										<XIcon aria-hidden />
										<span className="sr-only">{m.taskline_checklist_remove({ item: item.text })}</span>
									</Button>
								</>
							) : (
								<span className={item.done ? "text-muted-foreground line-through" : undefined}>{item.text}</span>
							)}
						</li>
					))}
				</ul>
			) : (
				<p className="text-muted-foreground text-sm">{m.taskline_no_checklist()}</p>
			)}
			{editable && items.length < CHECKLIST_MAX ? (
				<form method="post" onSubmit={add} className="flex gap-2" data-testid="task-add-check">
					<label htmlFor={`${headingId}-new`} className="sr-only">
						{m.taskline_checklist_add()}
					</label>
					<Input
						id={`${headingId}-new`}
						name="item"
						placeholder={m.taskline_checklist_add()}
						maxLength={TASK_TITLE_MAX}
						autoComplete="off"
					/>
					<Button type="submit" variant="outline">
						<PlusIcon aria-hidden />
						{m.taskline_add()}
					</Button>
				</form>
			) : null}
		</section>
	);
}
