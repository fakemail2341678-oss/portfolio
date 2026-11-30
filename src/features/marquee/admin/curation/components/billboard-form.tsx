import { formOptions } from "@tanstack/react-form";
import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi, Link, useNavigate } from "@tanstack/react-router";
import { CrudForm, crudFormKey, useCrudForm } from "@/components/crud/use-crud-form";
import { formValidators, useAppForm } from "@/components/forms";
import { AsyncComboboxField } from "@/components/forms/fields/async-combobox-field";
import { LocalizedField } from "@/components/forms/fields/localized-fields";
import { FormSection, StickyFormBar } from "@/components/page/form-layout";
import { Page, PageHeader } from "@/components/page/page";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";
import type { MarqueePage } from "../../../search";
import { marqueeAdminKeys } from "../../keys";
import { PAGE_LABELS } from "../../labels";
import { marqueeAdminMutations, marqueeBillboardQueryOptions } from "../../queries";
import { type AdminBillboard, type BillboardFormValues, billboardInputSchema } from "../../schema";
import { MARQUEE_PAGES } from "../../search";
import { savedOption, titleSearch } from "./title-list-field";

const newRoute = getRouteApi("/_admin/admin/marquee/billboard/new");
const editRoute = getRouteApi("/_admin/admin/marquee/billboard/$id");

const billboardFormOptions = (page: MarqueePage, item?: AdminBillboard) =>
	formOptions({
		defaultValues: {
			page: item?.page ?? page,
			title: item ? `${item.media}:${item.tmdbId}` : "",
			tagline: item?.tagline ?? { en: "", ne: "" },
			startsOn: item?.startsOn ?? "",
			endsOn: item?.endsOn ?? "",
		} as BillboardFormValues,
		validators: formValidators(billboardInputSchema),
	});

/**
 * A billboard slot (PLAN Task 69): a title from TMDB's search, the page it leads, its
 * dates and its own tagline. Without dates it shows until it's deleted.
 */
function BillboardForm({ page, item }: { page: MarqueePage; item?: AdminBillboard }) {
	const navigate = useNavigate();
	const crud = useCrudForm({
		item,
		toInput: (values: BillboardFormValues) => billboardInputSchema.parse(values),
		create: marqueeAdminMutations.createBillboard(),
		update: marqueeAdminMutations.updateBillboard(),
		invalidate: [marqueeAdminKeys.all],
		reload: item && marqueeAdminKeys.billboard(item.id),
		onSaved: (saved) => navigate({ to: "/admin/marquee/billboard", search: { page: saved.page } }),
	});
	const form = useAppForm({ ...billboardFormOptions(page, item), ...crud.formProps });
	return (
		<CrudForm form={form} crud={crud} data-testid="marquee-billboard-form">
			<FormSection title={m.marquee_admin_billboard_section_title()}>
				<form.AppField name="title">
					{() => (
						<AsyncComboboxField
							{...titleSearch}
							label={m.marquee_admin_billboard_title_label()}
							description={m.marquee_admin_billboard_title_hint()}
							placeholder={m.marquee_admin_title_search()}
							searchPlaceholder={m.marquee_admin_title_search()}
							selected={item ? [savedOption(item)] : []}
						/>
					)}
				</form.AppField>
				<form.AppField name="page">
					{(field) => (
						<field.SelectField
							label={m.marquee_admin_billboard_page()}
							options={MARQUEE_PAGES.map((value) => ({ value, label: PAGE_LABELS[value]() }))}
						/>
					)}
				</form.AppField>
				<LocalizedField
					form={form}
					fields="tagline"
					label={m.marquee_admin_billboard_tagline()}
					description={m.marquee_admin_billboard_tagline_hint()}
					maxLength={120}
					optional
				/>
			</FormSection>
			<FormSection
				title={m.marquee_admin_billboard_section_dates()}
				description={m.marquee_admin_billboard_section_dates_hint()}
			>
				<div className="grid gap-6 sm:grid-cols-2">
					<form.AppField name="startsOn">
						{(field) => <field.DateField label={m.marquee_admin_billboard_starts()} optional />}
					</form.AppField>
					<form.AppField name="endsOn">
						{(field) => <field.DateField label={m.marquee_admin_billboard_ends()} optional />}
					</form.AppField>
				</div>
			</FormSection>
			<StickyFormBar
				submitLabel={item ? m.crud_save() : m.marquee_admin_billboard_submit()}
				pendingLabel={m.crud_saving()}
				cancel={
					<Button variant="ghost" asChild>
						<Link to="/admin/marquee/billboard" search={{ page: item?.page ?? page }}>
							{m.crud_back()}
						</Link>
					</Button>
				}
			/>
		</CrudForm>
	);
}

export function MarqueeBillboardNewPage() {
	const { page } = newRoute.useSearch();
	return (
		<Page width="full">
			<PageHeader title={m.marquee_admin_billboard_new_title()} description={m.marquee_admin_billboard_description()} />
			<BillboardForm page={page} />
		</Page>
	);
}

export function MarqueeBillboardEditPage() {
	const { id } = editRoute.useParams();
	const { data: item } = useSuspenseQuery(marqueeBillboardQueryOptions(id));
	return (
		<Page width="full">
			<PageHeader
				title={m.marquee_admin_billboard_edit_title()}
				description={m.marquee_admin_billboard_description()}
			/>
			<BillboardForm key={crudFormKey(item)} page={item.page} item={item} />
		</Page>
	);
}
