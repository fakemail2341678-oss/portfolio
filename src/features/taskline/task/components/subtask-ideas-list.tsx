import { LoaderCircleIcon, PlusIcon, SparklesIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { errorMessage } from "@/components/errors/error-page";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";
import { tasklineMutations } from "../../queries";

/**
 * "Suggest subtasks" (decision 0378): on a member's click, the AI (Google Gemini) drafts
 * subtasks from the task. Each is only an idea until the member adds it, one by one or all
 * at once, through the usual subtask create. The note beside the button says what is sent.
 */
export function SubtaskIdeasList({
	ws,
	taskRef,
	onAdd,
}: {
	ws: string;
	taskRef: string;
	onAdd: (title: string) => void;
}) {
	const [ideas, setIdeas] = useState<string[]>([]);
	// Nothing is written: the ideas show here, and adding one is its own write.
	const suggest = useCrudMutation(
		{
			...tasklineMutations.suggestSubtasks(),
			onSuccess: (titles) => {
				setIdeas(titles);
				if (titles.length === 0) toast.info(m.taskline_assist_no_ideas());
			},
		},
		{
			invalidate: [],
			onFailure: (error) => toast.error(m.taskline_assist_failed(), { description: errorMessage(error) }),
		},
	);
	const add = (title: string) => {
		onAdd(title);
		setIdeas((list) => list.filter((each) => each !== title));
	};
	const addAll = () => {
		for (const title of ideas) onAdd(title);
		setIdeas([]);
	};

	return (
		<div className="flex flex-col gap-2" data-testid="task-subtask-ideas">
			<div className="flex flex-wrap items-center gap-x-3 gap-y-1">
				<Button
					type="button"
					variant="outline"
					size="sm"
					disabled={suggest.isPending}
					onClick={() => suggest.mutate({ ws, ref: taskRef })}
				>
					{suggest.isPending ? (
						<LoaderCircleIcon className="animate-spin motion-reduce:animate-none" aria-hidden />
					) : (
						<SparklesIcon aria-hidden />
					)}
					{suggest.isPending ? m.taskline_assist_suggesting() : m.taskline_assist_suggest()}
				</Button>
				<p className="text-caption text-muted-foreground">{m.taskline_assist_note()}</p>
			</div>
			{ideas.length > 0 ? (
				<>
					<ul className="flex flex-col divide-y rounded-md border border-dashed" aria-label={m.taskline_assist_ideas()}>
						{ideas.map((title) => (
							<li key={title} className="flex items-center gap-2 py-1 ps-3 pe-1 text-body">
								<span className="min-w-0 flex-1">{title}</span>
								<Button
									type="button"
									variant="ghost"
									size="sm"
									onClick={() => add(title)}
									aria-label={m.taskline_assist_add_one({ title })}
								>
									<PlusIcon aria-hidden />
									{m.taskline_add()}
								</Button>
							</li>
						))}
					</ul>
					<div className="flex flex-wrap gap-2">
						<Button type="button" variant="outline" size="sm" onClick={addAll}>
							{m.taskline_assist_add_all()}
						</Button>
						<Button type="button" variant="ghost" size="sm" onClick={() => setIdeas([])}>
							{m.taskline_assist_dismiss()}
						</Button>
					</div>
				</>
			) : null}
		</div>
	);
}
