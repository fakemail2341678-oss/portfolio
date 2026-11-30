import { DescriptionList } from "@/components/data-display/description-list";
import { FormRail } from "@/components/page/form-layout";
import { formatDate } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import type { TestCrudDetail } from "../schema";

/**
 * The rail beside the item's form (`FormLayout`, decision 0309): how items work, and for an
 * item that exists, its dates.
 */
export function TestCrudRail({ item }: { item?: TestCrudDetail }) {
	return (
		<>
			<FormRail title={m.test_crud_rail_help_title()} data-testid="test-crud-rail-help">
				<p>{m.test_crud_rail_help_body()}</p>
			</FormRail>
			{item ? (
				<FormRail title={m.test_crud_rail_record_title()} data-testid="test-crud-rail-record">
					<DescriptionList
						layout="stacked"
						items={[
							{ label: m.test_crud_rail_created(), value: formatDate(item.createdAt) },
							{ label: m.test_crud_rail_updated(), value: formatDate(item.updatedAt) },
							{
								label: m.test_crud_rail_published(),
								value: item.publishedAt ? formatDate(item.publishedAt) : m.test_crud_rail_not_published(),
							},
						]}
					/>
				</FormRail>
			) : null}
		</>
	);
}
