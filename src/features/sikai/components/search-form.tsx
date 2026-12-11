import { useNavigate } from "@tanstack/react-router";
import { SearchIcon } from "lucide-react";
import { type SubmitEvent, useId } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import { localizeHref } from "@/paraglide/runtime";

/**
 * Sikai's search field (decision 0449): a GET form to /dev/learn/search, so it works before the
 * page's JavaScript runs; with it, a client navigation. In the masthead it is the slot on the
 * steel; on the search page, the field with its button.
 */
export function SearchForm({
	variant,
	defaultValue = "",
	className,
}: {
	variant: "masthead" | "page";
	defaultValue?: string;
	className?: string;
}) {
	const id = useId();
	const navigate = useNavigate();
	const submit = (event: SubmitEvent<HTMLFormElement>) => {
		event.preventDefault();
		const q = String(new FormData(event.currentTarget).get("q") ?? "").trim();
		void navigate({ to: "/dev/learn/search", search: q ? { q } : {} });
	};
	const masthead = variant === "masthead";
	return (
		<search className={className}>
			<form
				action={localizeHref("/dev/learn/search")}
				method="get"
				onSubmit={submit}
				className="relative flex items-center gap-2"
			>
				<label htmlFor={id} className="sr-only">
					{m.sikai_search_label()}
				</label>
				<SearchIcon
					aria-hidden
					className={cn(
						"pointer-events-none absolute start-2.5 size-4",
						masthead ? "text-sk-on-steel-muted" : "text-sk-muted",
					)}
				/>
				<Input
					id={id}
					name="q"
					type="search"
					defaultValue={defaultValue}
					placeholder={m.sikai_search_placeholder()}
					maxLength={120}
					className={cn(
						"ps-8",
						masthead
							? "h-8 w-56 bg-sk-steel-deep text-sk-on-steel placeholder:text-sk-on-steel-muted lg:w-72"
							: "h-10 bg-sk-card text-sk-read",
					)}
				/>
				{masthead ? null : <Button type="submit">{m.sikai_search_submit()}</Button>}
			</form>
		</search>
	);
}
