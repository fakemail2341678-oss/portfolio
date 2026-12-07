import { LoaderCircleIcon, SparklesIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { errorMessage } from "@/components/errors/error-page";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";
import { tasklineMutations } from "../../queries";

/**
 * "Summarize" on a task's history (decision 0378): on a member's click, the AI (Google Gemini)
 * reads the task's fields, history and comments and says where it stands in a few sentences.
 * The note beside the button says what is sent. Nothing is saved: the summary is gone on reload.
 */
export function TaskSummaryPanel({ ws, taskRef }: { ws: string; taskRef: string }) {
	const [summary, setSummary] = useState<string | null>(null);
	// Nothing is written: the answer shows here, so no list is refreshed.
	const summarize = useCrudMutation(
		{ ...tasklineMutations.summarizeTask(), onSuccess: (text) => setSummary(text || null) },
		{
			invalidate: [],
			onFailure: (error) => toast.error(m.taskline_assist_failed(), { description: errorMessage(error) }),
		},
	);
	return (
		<div className="flex flex-col gap-3" data-testid="task-summary">
			<div className="flex flex-wrap items-center gap-x-3 gap-y-1">
				<Button
					type="button"
					variant="outline"
					size="sm"
					disabled={summarize.isPending}
					onClick={() => summarize.mutate({ ws, ref: taskRef })}
				>
					{summarize.isPending ? (
						<LoaderCircleIcon className="animate-spin motion-reduce:animate-none" aria-hidden />
					) : (
						<SparklesIcon aria-hidden />
					)}
					{summarize.isPending ? m.taskline_assist_summarizing() : m.taskline_assist_summarize()}
				</Button>
				<p className="text-caption text-muted-foreground">{m.taskline_assist_note()}</p>
			</div>
			<div aria-live="polite">
				{summary ? (
					<p className="max-w-prose whitespace-pre-line rounded-md border bg-surface-2 px-3 py-2 text-body">
						{summary}
					</p>
				) : null}
			</div>
		</div>
	);
}
