import { mutationOptions, type QueryClient, queryOptions } from "@tanstack/react-query";
import {
	createForm,
	deleteForm,
	getForm,
	getFormResults,
	listForms,
	setFormStatus,
	updateForm,
} from "@/functions/apps/forms";
import { getPublicForm } from "@/functions/apps/forms-public";
import { deletedAlready } from "@/lib/crud/write-endings";
import { formsKeys } from "./keys";
import type { CreateFormInput, SaveFormInput, SetFormStatusInput } from "./schema";

export const formsListQueryOptions = (userId: string) =>
	queryOptions({ queryKey: formsKeys.list(userId), queryFn: () => listForms() });

export const formQueryOptions = (userId: string, id: string) =>
	queryOptions({ queryKey: formsKeys.form(userId, id), queryFn: () => getForm({ data: { id } }) });

export const formResultsQueryOptions = (userId: string, id: string, page: number) =>
	queryOptions({
		queryKey: formsKeys.results(userId, id, page),
		queryFn: () => getFormResults({ data: { id, page } }),
	});

export const publicFormQueryOptions = (slug: string) =>
	queryOptions({ queryKey: formsKeys.public(slug), queryFn: () => getPublicForm({ data: { slug } }) });

/**
 * Forms' writes, run by useCrudMutation over the collections of ./collection.ts (decision
 * 0321). Opening or closing a form sets one field and a delete whose form is gone has done
 * its job, so both are safe to send again. A new form and the builder's save wait.
 */
export const formMutations = {
	create: () =>
		mutationOptions({
			mutationKey: [...formsKeys.all, "create"],
			mutationFn: (input: CreateFormInput) => createForm({ data: input }),
		}),
	/** The builder's save: the answer is the saved form, put in its query (the next save starts from its version). */
	save: (queryClient: QueryClient, userId: string) =>
		mutationOptions({
			mutationKey: [...formsKeys.all, "save"],
			mutationFn: (input: SaveFormInput) => updateForm({ data: input }),
			onSuccess: (form) => queryClient.setQueryData(formsKeys.form(userId, form.id), form),
		}),
	status: () =>
		mutationOptions({
			mutationKey: [...formsKeys.all, "status"],
			mutationFn: (input: SetFormStatusInput) => setFormStatus({ data: input }),
		}),
	delete: () =>
		mutationOptions({
			mutationKey: [...formsKeys.all, "delete"],
			mutationFn: (id: string) => deleteForm({ data: { id } }).catch(deletedAlready),
		}),
};
