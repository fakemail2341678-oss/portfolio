import { formOptions } from "@tanstack/react-form";
import { Link, useNavigate } from "@tanstack/react-router";
import { useCrudCollection } from "@/components/crud/use-crud-collection";
import { CrudForm, useCrudForm } from "@/components/crud/use-crud-form";
import { formValidators, useAppForm } from "@/components/forms";
{{#localized}}
import { LocalizedField } from "@/components/forms/fields/localized-fields";
{{/localized}}
{{#public}}
import { SlugField, slugValidators } from "@/components/forms/fields/slug-field";
{{/public}}
import { FormSection, StickyFormBar } from "@/components/page/form-layout";
import { Button } from "@/components/ui/button";
{{#public}}
import { is__Pascal__SlugFree } from "@/functions/__name__";
{{/public}}
import { useOwnAccess } from "@/hooks/use-can";
import { insertRows, updateRows } from "@/lib/crud/collection";
import { m } from "@/paraglide/messages";
import { __camel__Rows } from "../collection";
import { __camel__Keys } from "../keys";
import { draft__Pascal__Row } from "../lib/draft-row";
import { __camel__Mutations } from "../queries";
import {
	__UPPER___SCOPES,
	type __Pascal__Detail,
	type __Pascal__FormValues,
	__camel__InputSchema,
} from "../schema";

/** The form's values for an item (or a new one) and its validation: shared by the form and its sections. */
export const __camel__FormOptions = (item?: __Pascal__Detail) =>
	formOptions({
		defaultValues: {
{{#localized}}
			title: item?.title ?? { en: "", ne: "" },
{{/localized}}
{{^localized}}
			title: item?.title ?? "",
{{/localized}}
{{#public}}
			slug: item?.slug ?? "",
{{/public}}
{{#localized}}
			summary: item?.summary ?? { en: "", ne: "" },
{{/localized}}
{{^localized}}
			summary: item?.summary ?? "",
{{/localized}}
{{#public}}
			published: item?.published ?? false,
{{/public}}
		} as __Pascal__FormValues,
		validators: formValidators(__camel__InputSchema),
	});

/**
 * Create and edit form, built only from the reusable fields; useCrudForm does
 * the rest (docs/guides/crud.md). The same Zod schema validates here and on the
 * server. Saving is optimistic (decision 0304): the list shows the row at once and
 * the form closes; a failure only the server sees reopens it with the input on its
 * fields, and a stale save with a reload. Render it with key={crudFormKey(item)}.
 */
export function __Pascal__Form({ item }: { item?: __Pascal__Detail }) {
	const navigate = useNavigate();
	const rows = useCrudCollection(__camel__Rows);
	// A new row is the user's own: what they may do to it until the server's row arrives.
	const own = useOwnAccess(__UPPER___SCOPES);
	const close = () => navigate({ to: "/admin/__name__" });
	const crud = useCrudForm({
		item,
		toInput: (values: __Pascal__FormValues) => __camel__InputSchema.parse(values),
		create: __camel__Mutations.create(),
		update: __camel__Mutations.update(),
		invalidate: [__camel__Keys.all],
		reload: item && __camel__Keys.detail(item.id),
		onSaved: close,
		// The save shows in the list at once; a refusal ({{#public}}a slug taken since, {{/public}}a stale version) reopens the form.
		optimistic: {
			create: (input) => insertRows(rows, [draft__Pascal__Row(input.id, input, own)]),
			update: (input) => updateRows(rows, [input.id], (row) => Object.assign(row, draft__Pascal__Row(input.id, input, row))),
			close,
		},
	});
	const form = useAppForm({ ...__camel__FormOptions(item), ...crud.formProps });

	return (
		<CrudForm form={form} crud={crud} data-testid="__name__-form">
			<FormSection title={m.__snake___section_content()} description={m.__snake___section_content_description()}>
{{#localized}}
				<LocalizedField form={form} fields="title" label={m.__snake___field_title()} maxLength={120} />
{{/localized}}
{{^localized}}
				<form.AppField name="title">
					{(field) => <field.TextField label={m.__snake___field_title()} maxLength={120} />}
				</form.AppField>
{{/localized}}
{{#public}}
				{/* New items: the slug follows the {{#localized}}English {{/localized}}title until the user edits it; a taken slug shows as you type. */}
				<form.AppField
					name="slug"
					validators={slugValidators({
						from: "title{{#localized}}.en{{/localized}}",
						isAvailable: (slug) => is__Pascal__SlugFree({ data: { slug, ...(item ? { id: item.id } : {}) } }),
					})}
				>
					{() => (
						<SlugField
							label={m.__snake___field_slug()}
							description={m.__snake___field_slug_description()}
							from="title{{#localized}}.en{{/localized}}"
							fromLabel={m.__snake___field_title()}
							prefix="/__name__/"
							linked={!item}
						/>
					)}
				</form.AppField>
{{/public}}
{{#localized}}
				<LocalizedField form={form} fields="summary" label={m.__snake___field_summary()} optional multiline maxLength={280} />
{{/localized}}
{{^localized}}
				<form.AppField name="summary">
					{(field) => (
						<field.TextareaField label={m.__snake___field_summary()} optional rows={3} maxLength={280} showCount />
					)}
				</form.AppField>
{{/localized}}
{{#public}}
				<form.AppField name="published">
					{(field) => (
						<field.SwitchField
							label={m.__snake___field_published()}
							description={m.__snake___field_published_description()}
						/>
					)}
				</form.AppField>
{{/public}}
			</FormSection>
			<StickyFormBar
				submitLabel={item ? m.crud_save() : m.crud_create()}
				pendingLabel={m.crud_saving()}
				cancel={
					<Button variant="ghost" asChild>
						<Link to="/admin/__name__">{m.crud_back()}</Link>
					</Button>
				}
			/>
		</CrudForm>
	);
}
