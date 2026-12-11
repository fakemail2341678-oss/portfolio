import { CircleAlertIcon, LoaderCircleIcon, SparklesIcon } from "lucide-react";
import { UserAvatar } from "@/components/data-display/user-avatar";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";
import { PRIORITY_ICONS, PRIORITY_LABELS, PRIORITY_TONES } from "../../labels";
import type { QuickAddContext, QuickAddDraft } from "../../lib/quick-add";
import { DueDate, LabelChip } from "../../task/components/task-badge";

/**
 * What quick add read from the line (decision 0479), under the new-task dialog's title:
 * the assignee, labels, due date and priority it found, and the `@` and `#` words it
 * couldn't place. With a Gemini key, "Read with AI" offers the model's reading instead,
 * with the note of what is sent. The panel is announced politely as it changes.
 */
export function QuickAddPanel({
	draft,
	names,
	reading,
	onReadWithAi,
}: {
	draft: QuickAddDraft;
	names: QuickAddContext;
	/** The AI is reading the line. */
	reading: boolean;
	onReadWithAi: () => void;
}) {
	const member = names.members.find((entry) => entry.id === draft.assigneeId);
	const labels = draft.labelIds.flatMap((id) => names.labels.filter((label) => label.id === id));
	const Priority = draft.priority === null ? null : PRIORITY_ICONS[draft.priority];
	const found = Boolean(member) || labels.length > 0 || draft.dueOn !== null || draft.priority !== null;
	return (
		<div className="flex flex-col gap-2" data-testid="quick-add-panel">
			<div aria-live="polite" className="flex min-h-6 flex-wrap items-center gap-x-3 gap-y-1 text-caption">
				{found ? <span className="sr-only">{m.taskline_quick_add_found()}</span> : null}
				{member ? (
					<span className="inline-flex items-center gap-1.5" data-testid="quick-add-assignee">
						<UserAvatar name={member.name} size="sm" />
						{m.taskline_assigned_to({ name: member.name })}
					</span>
				) : null}
				{labels.map((label) => (
					<LabelChip key={label.id} label={label} />
				))}
				{draft.dueOn ? <DueDate dueOn={draft.dueOn} today={names.today} closed={false} /> : null}
				{draft.priority !== null && Priority ? (
					<span className="inline-flex items-center gap-1 text-muted-foreground">
						<Priority className={`size-3.5 ${PRIORITY_TONES[draft.priority]}`} aria-hidden />
						{m.taskline_priority_label({ priority: PRIORITY_LABELS[draft.priority]() })}
					</span>
				) : null}
				{draft.unmatched.length > 0 ? (
					<span className="inline-flex items-center gap-1 text-warning" data-testid="quick-add-unmatched">
						<CircleAlertIcon className="size-3.5" aria-hidden />
						{m.taskline_quick_add_unmatched({ words: draft.unmatched.join(", ") })}
					</span>
				) : null}
				{!found && draft.unmatched.length === 0 ? (
					<span className="text-muted-foreground">{m.taskline_quick_add_hint()}</span>
				) : null}
			</div>
			{names.ai ? (
				<div className="flex flex-wrap items-center gap-x-3 gap-y-1">
					<Button
						type="button"
						variant="outline"
						size="sm"
						disabled={reading || draft.title.length + draft.unmatched.length === 0}
						onClick={onReadWithAi}
					>
						{reading ? (
							<LoaderCircleIcon className="animate-spin motion-reduce:animate-none" aria-hidden />
						) : (
							<SparklesIcon aria-hidden />
						)}
						{reading ? m.taskline_quick_add_reading() : m.taskline_quick_add_read()}
					</Button>
					<p className="text-caption text-muted-foreground">{m.taskline_quick_add_note()}</p>
				</div>
			) : null}
		</div>
	);
}
