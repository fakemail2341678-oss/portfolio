import { formOptions } from "@tanstack/react-form";
import { Link, useNavigate } from "@tanstack/react-router";
import { type ReactNode, useRef } from "react";
import { useCrudCollection } from "@/components/crud/use-crud-collection";
import { CrudForm, useCrudForm } from "@/components/crud/use-crud-form";
import { formValidators, useAppForm, withForm } from "@/components/forms";
import { PhoneField } from "@/components/forms/fields/phone-field";
import { SlugField, slugValidators } from "@/components/forms/fields/slug-field";
import { FormSection, StickyFormBar } from "@/components/page/form-layout";
import { Button } from "@/components/ui/button";
import { ImageGalleryField } from "@/features/attachments/components/image-gallery-field";
import { TEST_CRUD_MAX_IMAGES } from "@/features/attachments/constants";
import { isTestCrudSlugFree } from "@/functions/test-crud";
import { useCan, useOwnAccess } from "@/hooks/use-can";
import { insertRows, updateRows } from "@/lib/crud/collection";
import { m } from "@/paraglide/messages";
import { testCrudRows } from "../collection";
import { testCrudKeys } from "../keys";
import { STATUS_LABELS } from "../labels";
import { draftTestCrudRow } from "../lib/draft-row";
import { testCrudMutations } from "../queries";
import {
	TEST_CRUD_SCOPES,
	TEST_CRUD_STATUSES,
	type TestCrudDetail,
	type TestCrudFormValues,
	testCrudFormSchema,
	toTestCrudInput,
} from "../schema";

/** The form's values for an item (or a new one) and its validation: shared by the form and its sections. */
export const testCrudFormOptions = (item?: TestCrudDetail) =>
	formOptions({
		defaultValues: {
			title: item?.title ?? "",
			slug: item?.slug ?? "",
			summary: item?.summary ?? "",
			body: item?.body ?? "",
			status: item?.status ?? "draft",
			price: item?.price ?? 0,
			phone: item?.phone ?? "",
			tags: item?.tags ?? [],
			images: (item?.images ?? []).map((preview) => ({ id: preview.id, alt: preview.alt, preview })),
		} as TestCrudFormValues,
		validators: formValidators(testCrudFormSchema),
	});

/** Status, price, contact and tags: a section of the form in its own component (withForm keeps its fields typed). */
const DetailsSection = withForm({
	...testCrudFormOptions(),
	render: function DetailsSection({ form }) {
		const statusOptions = TEST_CRUD_STATUSES.map((status) => ({ value: status, label: STATUS_LABELS[status]() }));
		// Publishing takes its own permission (the server checks it too, decision 0355).
		const canPublish = useCan("test-crud:publish");
		return (
			<>
				<div className="grid gap-6 sm:grid-cols-2">
					{canPublish ? (
						<form.AppField name="status">
							{(field) => <field.RadioGroupField label={m.test_crud_field_status()} options={statusOptions} />}
						</form.AppField>
					) : null}
					<form.AppField name="price">
						{(field) => <field.CurrencyField label={m.test_crud_field_price()} />}
					</form.AppField>
				</div>
				<form.AppField name="phone">{() => <PhoneField label={m.test_crud_field_phone()} optional />}</form.AppField>
				<form.AppField name="tags">
					{(field) => <field.TagsInputField label={m.test_crud_field_tags()} optional />}
				</form.AppField>
			</>
		);
	},
});

/**
 * Create and edit form, built only from the reusable fields; useCrudForm does
 * the rest (docs/guides/crud.md). The same Zod schema validates here and on the
 * server. Saving is optimistic (decision 0304): the list shows the row at once and
 * the form closes; a failure only the server sees reopens it with the input on its
 * fields, and a stale save with a reload. Render it with key={crudFormKey(item)}.
 * Only the server sees a slug taken since, or an image it rejects.
 */
export function TestCrudForm({
	item,
	onSaved,
	onCancel,
	rail,
	className,
}: {
	item?: TestCrudDetail;
	/** Beside the form on its page (`TestCrudRail`); none in the edit dialog. */
	rail?: ReactNode;
	/** After a successful save (default: go to the list). The edit dialog closes itself instead. */
	onSaved?: () => unknown;
	/** Replaces the "Back to the list" link with a button (the edit dialog's close). */
	onCancel?: () => void;
	className?: string;
}) {
	const navigate = useNavigate();
	/** Image uploads in progress (submitting waits for them). */
	const uploading = useRef(false);
	const rows = useCrudCollection(testCrudRows);
	// A new row is the user's own: what they may do to it until the server's row arrives.
	const own = useOwnAccess(TEST_CRUD_SCOPES);
	const close = onSaved ?? (() => navigate({ to: "/admin/test-crud" }));
	// learn:start form
	const crud = useCrudForm({
		item,
		toInput: toTestCrudInput,
		create: testCrudMutations.create(),
		update: testCrudMutations.update(),
		invalidate: [testCrudKeys.all],
		reload: item && testCrudKeys.detail(item.id),
		onSaved: close,
		// The save shows in the list at once; a refusal (a slug taken since, a stale version) reopens the form.
		optimistic: {
			create: (input, values) => insertRows(rows, [draftTestCrudRow(input.id, input, values, own)]),
			update: (input, values) =>
				updateRows(rows, [input.id], (row) => Object.assign(row, draftTestCrudRow(input.id, input, values, row, row))),
			close,
		},
	});
	const form = useAppForm({ ...testCrudFormOptions(item), ...crud.formProps });
	// learn:end form

	return (
		<CrudForm form={form} crud={crud} rail={rail} className={className} data-testid="test-crud-form">
			<FormSection title={m.test_crud_section_content()} description={m.test_crud_section_content_description()}>
				<form.AppField name="title">
					{(field) => <field.TextField label={m.test_crud_field_title()} maxLength={120} />}
				</form.AppField>
				{/* New items: the slug follows the title until the user edits it; a taken slug shows as you type. */}
				<form.AppField
					name="slug"
					validators={slugValidators({
						from: "title",
						isAvailable: (slug) => isTestCrudSlugFree({ data: { slug, ...(item ? { id: item.id } : {}) } }),
					})}
				>
					{() => (
						<SlugField
							label={m.test_crud_field_slug()}
							description={m.test_crud_field_slug_description()}
							from="title"
							fromLabel={m.test_crud_field_title()}
							linked={!item}
						/>
					)}
				</form.AppField>
				<form.AppField name="summary">
					{(field) => (
						<field.TextareaField label={m.test_crud_field_summary()} optional rows={3} maxLength={280} showCount />
					)}
				</form.AppField>
				<form.AppField name="body">
					{(field) => <field.RichTextField label={m.test_crud_field_body()} optional />}
				</form.AppField>
			</FormSection>
			<FormSection title={m.test_crud_section_details()} description={m.test_crud_section_details_description()}>
				<DetailsSection form={form} />
			</FormSection>
			<FormSection title={m.test_crud_section_images()} description={m.test_crud_section_images_description()}>
				<form.AppField
					name="images"
					validators={{ onSubmit: () => (uploading.current ? m.attachments_field_wait() : undefined) }}
				>
					{() => (
						<ImageGalleryField
							label={m.test_crud_field_image()}
							scope="test-crud"
							max={TEST_CRUD_MAX_IMAGES}
							onBusyChange={(busy) => {
								uploading.current = busy;
							}}
						/>
					)}
				</form.AppField>
			</FormSection>
			<StickyFormBar
				submitLabel={item ? m.crud_save() : m.crud_create()}
				pendingLabel={m.crud_saving()}
				cancel={
					onCancel ? (
						<Button type="button" variant="ghost" onClick={onCancel}>
							{m.common_cancel()}
						</Button>
					) : (
						<Button variant="ghost" asChild>
							<Link to="/admin/test-crud">{m.crud_back()}</Link>
						</Button>
					)
				}
			/>
		</CrudForm>
	);
}
