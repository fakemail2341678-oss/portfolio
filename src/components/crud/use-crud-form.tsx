import type { AnyFormApi } from "@tanstack/react-form";
import { type QueryKey, type UseMutationOptions, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { type ComponentType, type PropsWithChildren, type ReactNode, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { errorMessage } from "@/components/errors/error-page";
import { handleSaveError, StaleVersionAlert, UnsavedChangesGuard } from "@/components/forms";
import { useFormContext } from "@/components/forms/contexts";
import { Form, FormErrorSummary } from "@/components/forms/form-components";
import { FormLayout } from "@/components/page/form-layout";
import { useActionShortcuts } from "@/hooks/use-shortcuts";
import { newId } from "@/lib/crud/write";
import { m } from "@/paraglide/messages";
import { useCrudMutation } from "./use-crud-mutation";

/** A saved record as edit forms see it: which one, and the version the edit starts from (0122). */
export type Versioned = { id: string; updatedAt: string };

/** An edit form's React key: another record, or a newer version of this one (after "Reload"), remounts it with fresh defaults. */
export const crudFormKey = (item: Versioned | undefined) => (item ? `${item.id}@${item.updatedAt}` : "new");

/** A refused optimistic save, waiting for its form to open again at `href` (decision 0304). */
type Returned = { values: unknown; error: unknown };
const returned = new Map<string, Returned>();

/**
 * Everything around a create or edit form that isn't its fields (docs/guides/crud.md):
 * the save through the feature's mutations (useCrudMutation), server field errors on
 * their fields, the stale-version check with its "Reload", the unsaved-changes guard,
 * the success toast and the refresh of the lists. The form itself stays the feature's
 * `useAppForm` over its `formOptions`, so its type is exact (and `withForm` sections of
 * it type-check):
 *
 *   const crud = useCrudForm({
 *     item, toInput: (values) => projectInputSchema.parse(values),
 *     create: projectMutations.create(), update: projectMutations.update(),
 *     invalidate: [projectKeys.all], reload: item && projectKeys.detail(item.id),
 *     onSaved: () => navigate({ to: "/admin/projects" }),
 *   });
 *   const form = useAppForm({ ...projectFormOptions(item), ...crud.formProps });
 *   return <CrudForm form={form} crud={crud}>…fields, StickyFormBar…</CrudForm>;   // rendered with key={crudFormKey(item)}
 *
 * With `optimistic` (decision 0304) the save shows in the list at once and the form
 * closes; a refusal opens it again, at the address it was submitted from, with the
 * input and the field errors (or the stale notice). It needs `<DbScope>` (the admin
 * layout), and the form must render `CrudForm` (or `CrudFormReturned` inside a dialog).
 */
export function useCrudForm<TValues, TInput, TItem extends Versioned, TCreated, TUpdated>({
	item,
	toInput,
	create,
	update,
	invalidate,
	reload,
	onSaved,
	messages,
	optimistic,
}: {
	/** The record being edited; absent for a new one. */
	item?: TItem | undefined;
	/** Form values -> the server input (the same schema the server validates with). */
	toInput: (values: TValues) => TInput;
	/**
	 * The feature's mutationOptions (queries.ts). An edit sends the input plus the item's id and
	 * version; a dialog whose one action isn't a versioned edit (invite, deactivate, a typed
	 * confirm) passes it as `create`, with no `item`. An optimistic create also sends `id`.
	 */
	create?: UseMutationOptions<TCreated, Error, TInput>;
	update?: UseMutationOptions<TUpdated, Error, TInput & Versioned>;
	/** Refreshed after a save: usually the feature's `keys.all`. */
	invalidate: ReadonlyArray<QueryKey>;
	/** What "Reload" refetches after a stale save: the record's query key (its new version re-keys the form, crudFormKey). */
	reload?: QueryKey | undefined;
	/** After the save and its toast: go back to the list, close the dialog. (An optimistic save calls `optimistic.close` instead.) */
	onSaved?: (saved: TCreated | TUpdated) => unknown;
	/** The success toasts (default "Created." / "Changes saved."), given what was sent and what the server answered. */
	messages?: {
		created?: (input: TInput, saved: TCreated) => string;
		saved?: (input: TInput, saved: TUpdated) => string;
	};
	/**
	 * Saves optimistically: `create` and `update` change the list's collection as the save
	 * will (`insertRows` with the client's id, `updateRows`), then `close` leaves the form.
	 * No success toast: the row shows the result. A kind with no function here waits.
	 */
	optimistic?: {
		create?: (input: TInput & { id: string }, values: TValues) => void;
		update?: (input: TInput & Versioned, values: TValues) => void;
		close: () => unknown;
	};
}) {
	const queryClient = useQueryClient();
	const router = useRouter();
	const saved = useRef(false);
	const [stale, setStale] = useState(false);
	// A refused optimistic save of this form, given back once (it opens with its input and errors).
	const [given, setGiven] = useState(() => returned.get(router.state.location.href));
	// Each Reload after a stale save: the form starts again from the record (CrudFormReturned resets it).
	const [reloads, setReloads] = useState(0);
	useEffect(() => {
		if (given) returned.delete(router.state.location.href);
	}, [given, router]);
	const mounted = useRef<AnyFormApi | null>(null);
	useEffect(
		() => () => {
			mounted.current = null;
		},
		[],
	);
	// learn:start give-back
	/** Each optimistic save: the values to give back, and where the form was. */
	const sent = useRef(new WeakMap<object, { values: TValues; href: string }>());

	const giveBack = (error: Error, input: object) => {
		const call = sent.current.get(input);
		if (!call) return;
		const form = mounted.current;
		// Where the router is going, not where it was: the close's navigation may still be under way
		// (a view transition, a slow loader), and the form it leaves must not take the errors (0306).
		if (form && router.latestLocation.href === call.href) {
			// Still open (nothing navigated): the errors go straight on the fields, and leaving asks again.
			saved.current = false;
			handleSaveError(form, error, () => setStale(true));
			return;
		}
		// Leaving: the form may still be on screen while the list loads, and its unsaved-changes guard
		// would block going back to it if this save counted as unsaved again (decision 0363). The form
		// that opens is a new one, with its own guard.
		returned.set(call.href, { values: call.values, error });
		void router.navigate({ href: call.href });
	};
	const quick = (kind: "create" | "update") => Boolean(optimistic?.[kind]);
	// learn:end give-back
	// A waiting save refreshes after it has left (onSubmit); an optimistic one inside the write.
	const creating = useCrudMutation(create ?? { mutationFn: unsupported }, {
		invalidate: quick("create") ? invalidate : [],
		optimistic: optimistic?.create
			? (input) => {
					const call = sent.current.get(input as object);
					if (call) optimistic.create?.(input as TInput & { id: string }, call.values);
				}
			: undefined,
		onChange: optimistic ? () => void optimistic.close() : undefined,
		onFailure: (error, input) => {
			if (quick("create")) giveBack(error, input as object);
		},
	});
	const updating = useCrudMutation(update ?? { mutationFn: unsupported }, {
		invalidate: quick("update") ? invalidate : [],
		optimistic: optimistic?.update
			? (input) => {
					const call = sent.current.get(input);
					if (call) optimistic.update?.(input, call.values);
				}
			: undefined,
		onChange: optimistic ? () => void optimistic.close() : undefined,
		onFailure: (error, input) => {
			if (quick("update")) giveBack(error, input);
		},
	});

	// learn:start submit
	const onSubmit = async ({ value, formApi }: { value: TValues; formApi: AnyFormApi }) => {
		mounted.current = formApi;
		try {
			const input = toInput(value);
			if (quick(item ? "update" : "create")) {
				saved.current = true;
				const call = { values: value, href: router.state.location.href };
				if (item) {
					const edit = { ...input, id: item.id, updatedAt: item.updatedAt };
					sent.current.set(edit, call);
					updating.mutate(edit);
				} else {
					const made = { ...input, id: newId() };
					sent.current.set(made, call);
					creating.mutate(made);
				}
				return;
			}
			let result: TCreated | TUpdated;
			let message: string;
			if (item) {
				const updated = await updating.mutateAsync({ ...input, id: item.id, updatedAt: item.updatedAt });
				message = messages?.saved?.(input, updated) ?? m.crud_toast_saved();
				result = updated;
			} else {
				const created = await creating.mutateAsync(input);
				message = messages?.created?.(input, created) ?? m.crud_toast_created();
				result = created;
			}
			saved.current = true;
			toast.success(message);
			// First leave (the edit page's own query is then inactive and isn't refetched), then refresh.
			await onSaved?.(result);
			await Promise.all(invalidate.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
		} catch (error) {
			handleSaveError(formApi, error, item ? () => setStale(true) : undefined);
		}
	};
	// learn:end submit

	// learn:start result
	return {
		/** Spread into useAppForm: the submit (useAppForm clears a field's stale errors on change), and a refused save's values. */
		formProps: given ? { onSubmit, defaultValues: given.values as TValues } : { onSubmit },
		/** Set after a stale save: what StaleVersionAlert's "Reload" runs. */
		stale:
			stale && reload
				? async () => {
						try {
							await queryClient.refetchQueries({ queryKey: reload, type: "active" }, { throwOnError: true });
						} catch (error) {
							toast.error(errorMessage(error));
							return;
						}
						// A new version re-keys the form (crudFormKey). The newest one may already have been
						// on the page (read while a refused optimistic save reopened it): then nothing re-keys,
						// so the notice and what was typed are dropped here (decision 0306).
						setGiven(undefined);
						setStale(false);
						setReloads((count) => count + 1);
					}
				: undefined,
		/** True once saved: leaving is then fine. */
		saved: () => saved.current,
		/** A refused optimistic save this form was opened again for: CrudFormReturned shows its errors. */
		returned: given ? { error: given.error, onStale: () => setStale(true) } : undefined,
		/** How many times "Reload" ran: CrudFormReturned resets the form to the record each time. */
		reloads,
	};
	// learn:end result
}

/** The parts of useCrudForm's state its status line shows. */
export type CrudFormState = Pick<ReturnType<typeof useCrudForm>, "stale" | "saved" | "returned" | "reloads">;

const unsupported = async (): Promise<never> => {
	throw new Error("useCrudForm: this form has no mutation for that kind of save");
};

/** Asks before leaving with unsaved edits; needs the form's context. */
function Guard({ saved }: { saved: () => boolean }) {
	const form = useFormContext();
	return <UnsavedChangesGuard when={() => !saved() && !form.state.isDefaultValue} />;
}

/**
 * A refused optimistic save's errors, put on the form it reopened once its fields are
 * there: on the fields, as the stale notice, or as a toast. CrudForm renders it; a form in
 * a dialog renders it last inside `form.AppForm`.
 */
export function CrudFormReturned({ crud }: { crud: Pick<CrudFormState, "returned" | "reloads"> }) {
	const form = useFormContext();
	const applied = useRef(false);
	const { returned: given, reloads } = crud;
	useEffect(() => {
		if (!given || applied.current) return;
		applied.current = true;
		handleSaveError(form, given.error, given.onStale);
	}, [form, given]);
	// After a Reload the record's values are the form's defaults again (the given ones are gone).
	useEffect(() => {
		if (reloads > 0) form.reset();
	}, [form, reloads]);
	return null;
}

// learn:start crud-form
/**
 * A create or edit form on its own page: the unsaved-changes guard, the <form>,
 * the stale alert and the error summary around the fields, laid out by `FormLayout`
 * with its `rail` beside the form (decision 0309). Mod+S saves it from anywhere on the page
 * (the key map's save, decision 0311). In a dialog, render FormDialog inside `form.AppForm`
 * instead and pass it `crud.stale`.
 */
export function CrudForm({
	form,
	crud,
	rail,
	className,
	children,
	"data-testid": testId,
}: {
	form: { AppForm: ComponentType<PropsWithChildren> };
	crud: CrudFormState;
	/** `FormRail`s beside the form: help, the record's facts, its activity. */
	rail?: ReactNode;
	className?: string;
	children: ReactNode;
	"data-testid"?: string;
}) {
	const element = useRef<HTMLFormElement>(null);
	useActionShortcuts({ save: () => element.current?.requestSubmit() });
	return (
		<form.AppForm>
			<Guard saved={crud.saved} />
			<FormLayout rail={rail}>
				<Form ref={element} className={className} data-testid={testId}>
					{crud.stale ? <StaleVersionAlert onReload={crud.stale} /> : null}
					<FormErrorSummary />
					{children}
				</Form>
			</FormLayout>
			<CrudFormReturned crud={crud} />
		</form.AppForm>
	);
}
// learn:end crud-form
