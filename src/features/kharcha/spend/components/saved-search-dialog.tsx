import { formOptions } from "@tanstack/react-form";
import { ArrowDownIcon, ArrowUpIcon, Trash2Icon } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { useCrudCollection } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { FormDialog } from "@/components/dialogs/form-dialog";
import { errorMessage } from "@/components/errors/error-page";
import { formValidators, handleSaveError, useAppForm } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { deleteRows, insertRows, updateRows } from "@/lib/crud/collection";
import { newId } from "@/lib/crud/write";
import type { RefusedSave } from "@/lib/crud/write-endings";
import { required } from "@/lib/validation";
import { m } from "@/paraglide/messages";
import { kharchaKeys } from "../../keys";
import { kharchaMutations } from "../../queries";
import { SAVED_SEARCH_NAME_MAX } from "../../schema";
import { searchRows } from "../collection";
import { BUILT_IN_SEARCHES, type OrderedSearch, placeAt } from "../lib/searches";

/**
 * Saved searches' dialogs (Task 93, loaded with the first one opened): saving the search
 * on screen under a name, and the caller's list of them: rename in place, move up or down
 * (the buttons, or Alt with an arrow on a row), delete. The built-in ones aren't listed:
 * they aren't the caller's to change.
 *
 * Every change shows at once in the caller's list (`searchRows`, decision 0328): a new search
 * at its end (the dialog closes, and opens again with the name and the error on a refusal),
 * a new name, a move, a delete with Undo.
 */
export default function SavedSearchDialogs({
	userId,
	dialog,
	query,
	searches,
	onClose,
	returned,
	onReturned,
}: {
	userId: string;
	dialog: "save" | "manage";
	query: string;
	searches: ReadonlyArray<OrderedSearch>;
	onClose: () => void;
	/** A save the server refused, given back: the save dialog opens again with it. */
	returned?: ReturnedSearch | undefined;
	onReturned?: ((returned: ReturnedSearch) => void) | undefined;
}) {
	return dialog === "save" ? (
		<SaveDialog
			userId={userId}
			query={query}
			searches={searches}
			onClose={onClose}
			returned={returned}
			onReturned={onReturned}
		/>
	) : (
		<ManageDialog userId={userId} searches={searches} onClose={onClose} />
	);
}

const nameSchema = z.object({ name: required({ max: SAVED_SEARCH_NAME_MAX }) });

/** A new saved search the server refused after its dialog closed: its name, and why. */
export type ReturnedSearch = RefusedSave<{ name: string }>;

function SaveDialog({
	userId,
	query,
	searches,
	onClose,
	returned,
	onReturned,
}: {
	userId: string;
	query: string;
	searches: ReadonlyArray<OrderedSearch>;
	onClose: () => void;
	returned: ReturnedSearch | undefined;
	onReturned: ((returned: ReturnedSearch) => void) | undefined;
}) {
	const rows = useCrudCollection(searchRows(userId));
	const save = useCrudMutation(kharchaMutations.saveSearch(), {
		invalidate: [kharchaKeys.me(userId)],
		// Last in the list, as the server places it.
		optimistic: (input) =>
			insertRows(rows, [{ ...input, position: Math.max(-1, ...searches.map((each) => each.position)) + 1 }]),
		onChange: onClose,
		onFailure: (error, input) => {
			if (onReturned) onReturned({ values: { name: input.name }, error });
			else toast.error(errorMessage(error));
		},
	});
	const form = useAppForm({
		...formOptions({
			defaultValues: returned?.values ?? { name: query.slice(0, SAVED_SEARCH_NAME_MAX) },
			validators: formValidators(nameSchema),
		}),
		onSubmit: ({ value }) => save.mutate({ id: newId(), name: value.name.trim(), query }),
	});
	// A refused save given back: its error on the name.
	useEffect(() => {
		if (returned) handleSaveError(form, returned.error);
	}, [form, returned]);
	return (
		<form.AppForm>
			<FormDialog
				title={m.kharcha_search_save_title()}
				description={m.kharcha_search_save_description({ query })}
				submitLabel={m.kharcha_save()}
				onClose={onClose}
				data-testid="kharcha-save-search-dialog"
			>
				<form.AppField name="name">
					{(field) => (
						<field.TextField label={m.kharcha_field_name()} maxLength={SAVED_SEARCH_NAME_MAX} autoComplete="off" />
					)}
				</form.AppField>
			</FormDialog>
		</form.AppForm>
	);
}

function ManageDialog({
	userId,
	searches,
	onClose,
}: {
	userId: string;
	searches: ReadonlyArray<OrderedSearch>;
	onClose: () => void;
}) {
	const rows = useCrudCollection(searchRows(userId));
	const invalidate = [kharchaKeys.me(userId)];
	// A move shows at once; the next one waits behind it (one write at a time per row).
	const reorder = useCrudMutation(kharchaMutations.reorderSearches(), {
		invalidate,
		optimistic: (ids) => updateRows(rows, ids, (row) => placeAt(row, ids)),
	});
	const remove = useCrudMutation(kharchaMutations.deleteSearch(), {
		invalidate,
		optimistic: (id) => deleteRows(rows, [id]),
		undo: (id) => m.kharcha_search_deleted({ name: rows.get(id)?.name ?? "" }),
	});
	const [announce, setAnnounce] = useState("");
	const move = (index: number, by: -1 | 1) => {
		const target = index + by;
		const search = searches[index];
		if (!search || target < 0 || target >= searches.length) return;
		const ids = searches.map((each) => each.id);
		ids.splice(index, 1);
		ids.splice(target, 0, search.id);
		reorder.mutate(ids);
		setAnnounce(
			m.kharcha_search_moved({ name: search.name, position: String(target + 1), count: String(searches.length) }),
		);
		// The row keeps the focus where it went.
		requestAnimationFrame(() => document.getElementById(`kh-search-${search.id}`)?.focus());
	};
	return (
		<Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
			<DialogContent data-testid="kharcha-manage-searches">
				<DialogHeader>
					<DialogTitle>{m.kharcha_spend_manage()}</DialogTitle>
					<DialogDescription>
						{m.kharcha_search_manage_description({
							builtIn: BUILT_IN_SEARCHES.map((each) => each.label()).join(", "),
						})}
					</DialogDescription>
				</DialogHeader>
				<p className="sr-only" aria-live="polite">
					{announce}
				</p>
				{searches.length === 0 ? (
					<p className="text-kh-muted text-sm">{m.kharcha_search_none()}</p>
				) : (
					<ol className="flex flex-col gap-2">
						{searches.map((search, index) => (
							<li
								key={search.id}
								id={`kh-search-${search.id}`}
								// biome-ignore lint/a11y/noNoninteractiveTabindex: a row is a tab stop so Alt+arrows can move it.
								tabIndex={0}
								aria-label={m.kharcha_search_row({ name: search.name, query: search.query })}
								// keys: Alt + arrows move the focused row, the list's own reorder model
								onKeyDown={(event) => {
									if (!event.altKey || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
									event.preventDefault();
									move(index, event.key === "ArrowUp" ? -1 : 1);
								}}
								className="flex flex-wrap items-center gap-2 rounded-md border border-kh-hair p-2 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
								data-testid="kharcha-saved-search"
							>
								<RenameField userId={userId} search={search} />
								<code className="kh-figures min-w-0 flex-1 basis-full truncate text-kh-muted text-xs sm:basis-auto">
									{search.query}
								</code>
								<div className="ms-auto flex items-center gap-1">
									<Button variant="ghost" size="icon" disabled={index === 0} onClick={() => move(index, -1)}>
										<ArrowUpIcon aria-hidden />
										<span className="sr-only">{m.kharcha_search_move_up({ name: search.name })}</span>
									</Button>
									<Button
										variant="ghost"
										size="icon"
										disabled={index === searches.length - 1}
										onClick={() => move(index, 1)}
									>
										<ArrowDownIcon aria-hidden />
										<span className="sr-only">{m.kharcha_search_move_down({ name: search.name })}</span>
									</Button>
									<Button variant="ghost" size="icon" onClick={() => remove.mutate(search.id)}>
										<Trash2Icon aria-hidden />
										<span className="sr-only">{m.kharcha_search_delete({ name: search.name })}</span>
									</Button>
								</div>
							</li>
						))}
					</ol>
				)}
				<p className="text-kh-muted text-xs">{m.kharcha_search_keys_hint()}</p>
			</DialogContent>
		</Dialog>
	);
}

/** A saved search's name, renamed in place: Enter or leaving the field saves a change. */
function RenameField({ userId, search }: { userId: string; search: OrderedSearch }) {
	const rows = useCrudCollection(searchRows(userId));
	const field = useRef<HTMLInputElement>(null);
	// The new name shows in the list at once; refused, the field and the list go back, said.
	const rename = useCrudMutation(kharchaMutations.renameSearch(), {
		invalidate: [kharchaKeys.me(userId)],
		optimistic: (input) =>
			updateRows(rows, [input.id], (row) => {
				row.name = input.name;
			}),
		onFailure: (error) => {
			if (field.current) field.current.value = search.name;
			toast.error(errorMessage(error));
		},
	});
	const id = useId();
	const commit = (input: HTMLInputElement) => {
		const name = input.value.trim();
		if (name === "" || name === search.name) {
			input.value = search.name;
			return;
		}
		rename.mutate({ id: search.id, name });
	};
	return (
		<>
			<label htmlFor={id} className="sr-only">
				{m.kharcha_search_rename({ name: search.name })}
			</label>
			<Input
				ref={field}
				id={id}
				defaultValue={search.name}
				maxLength={SAVED_SEARCH_NAME_MAX}
				className="h-8 w-44"
				onBlur={(event) => commit(event.currentTarget)}
				// keys: Enter saves the name without submitting the dialog, the field's own key
				onKeyDown={(event) => {
					if (event.key === "Enter") {
						event.preventDefault();
						commit(event.currentTarget);
					}
				}}
			/>
		</>
	);
}
