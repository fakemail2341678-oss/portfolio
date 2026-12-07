import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { Trash2Icon } from "lucide-react";
import { CrudFormReturned, useCrudForm } from "@/components/crud/use-crud-form";
import { deletedMessage, useCrudCollection, useLiveRows, useRowMarks } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { WriteMark } from "@/components/crud/write-mark";
import { FilterBar } from "@/components/filters/filter-bar";
import { SearchFilter } from "@/components/filters/filters";
import { formValidators, useAppForm } from "@/components/forms";
import { Form } from "@/components/forms/form-components";
import { Pagination } from "@/components/navigation/pagination";
import { EmptyState } from "@/components/page/empty-state";
import { Page, PageHeader } from "@/components/page/page";
import { Button } from "@/components/ui/button";
import { deleteRows, insertRows } from "@/lib/crud/collection";
import { formatDateTime } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { __camel__Rows } from "../collection";
import { __camel__Keys } from "../keys";
import { __camel__ListQueryOptions, __camel__Mutations } from "../queries";
import { type __Pascal__FormValues, __camel__FieldsSchema } from "../schema";
import type { __Pascal__Search } from "../search";

const route = getRouteApi("/__routeDir__/__name__");

const EMPTY: __Pascal__FormValues = { title: "", notes: "" };

/** /app/__product__/__name__: the view, with the URL's search. */
export function __Pascal__Page() {
	return <__Pascal__View search={route.useSearch()} />;
}

/**
 * The caller's rows, searched and paged by the URL, with a form that adds one and a delete
 * with Undo. Both writes show at once (the write engine, decision 0304): a refused add comes
 * back into the form with its errors, a refused delete puts the row back.
 */
export function __Pascal__View({ search }: { search: __Pascal__Search }) {
	const { data: page } = useSuspenseQuery(__camel__ListQueryOptions(search));
	const rows = useCrudCollection(__camel__Rows);
	const items = useLiveRows(rows, page.items);
	const markOf = useRowMarks(rows);
	const crud = useCrudForm({
		toInput: (values: __Pascal__FormValues) => __camel__FieldsSchema.parse(values),
		create: __camel__Mutations.create(),
		invalidate: [__camel__Keys.all],
		optimistic: {
			create: (input) => insertRows(rows, [{ ...input, updatedAt: new Date().toISOString() }]),
			close: (): void => form.reset(EMPTY),
		},
	});
	const form = useAppForm({ defaultValues: EMPTY, validators: formValidators(__camel__FieldsSchema), ...crud.formProps });
	const remove = useCrudMutation(__camel__Mutations.delete(), {
		invalidate: [__camel__Keys.all],
		optimistic: (ids) => deleteRows(rows, ids),
		// No confirm: the row leaves at once, and Undo puts it back before the delete is sent.
		undo: (ids) => deletedMessage(rows, ids, (row) => row.title),
	});

	return (
		<Page width="full" data-testid="__full__">
			<PageHeader title={m.__fullSnake___title()} description={m.__fullSnake___description()}>
				<FilterBar values={search}>
					<SearchFilter label={m.__fullSnake___search()} value={search.q} />
				</FilterBar>
			</PageHeader>
			<form.AppForm>
				<Form className="flex flex-wrap items-end gap-3" data-testid="__full__-form">
					<div className="min-w-64 flex-1">
						<form.AppField name="title">
							{(field) => <field.TextField label={m.__fullSnake___field_title()} maxLength={120} />}
						</form.AppField>
					</div>
					<form.SubmitButton>{m.__fullSnake___add()}</form.SubmitButton>
				</Form>
				<CrudFormReturned crud={crud} />
			</form.AppForm>
			{items.length === 0 ? (
				<EmptyState
					variant={search.q ? "no-matches" : "empty"}
					description={search.q ? m.__fullSnake___empty_filtered() : m.__fullSnake___empty()}
				/>
			) : (
				<ul className="divide-y rounded-md border" data-testid="__full__-list">
					{items.map((row) => {
						const mark = markOf(row);
						return (
							<li key={row.id} className="flex flex-wrap items-center gap-3 px-3 py-2" data-write={mark?.state}>
								<span className="min-w-0 flex-1 truncate font-medium">{row.title}</span>
								{mark ? <WriteMark mark={mark} /> : null}
								<span className="text-muted-foreground text-sm">{formatDateTime(row.updatedAt)}</span>
								<Button
									type="button"
									variant="ghost"
									size="icon-sm"
									aria-label={m.__fullSnake___delete({ title: row.title })}
									onClick={() => void remove.mutateAsync([row.id]).catch(() => undefined)}
								>
									<Trash2Icon aria-hidden />
								</Button>
							</li>
						);
					})}
				</ul>
			)}
			<Pagination page={search.page} pageCount={page.pageCount} total={page.total} hideWhenSingle />
		</Page>
	);
}
