import { getRouteApi } from "@tanstack/react-router";
import { CrudListPage, CrudListPending } from "@/components/crud/crud-list-page";
import { NewButton } from "@/components/crud/new-button";
import { useCrudCollection } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import type { DataTableColumn } from "@/components/data-table";
import { SearchFilter, SelectFilter } from "@/components/filters/filters";
import { useListPage } from "@/hooks/use-list-page";
import { deleteRows } from "@/lib/crud/collection";
import { choiceChip, defineFilters, textChip } from "@/lib/crud/filters";
import { formatDateTime } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { marqueeTakedownRows } from "../../collection";
import { TitleCell, titleText } from "../../components/title-cell";
import { marqueeAdminKeys } from "../../keys";
import { MEDIA_LABELS } from "../../labels";
import { marqueeAdminMutations, marqueeTakedownsQueryOptions } from "../../queries";
import type { AdminTakedown } from "../../schema";
import {
	MARQUEE_MEDIA_FILTERS,
	MARQUEE_TAKEDOWNS_TABLE_ID,
	type MarqueeMediaFilter,
	type MarqueeTakedownSearch,
} from "../../search";

const route = getRouteApi("/_admin/admin/marquee/titles/");

const mediaFilterLabel = (media: MarqueeMediaFilter) =>
	media === "all" ? m.marquee_admin_filter_all() : MEDIA_LABELS[media]();

const columns: ReadonlyArray<DataTableColumn<AdminTakedown>> = [
	{
		id: "title",
		header: m.marquee_admin_col_title,
		cellClassName: "max-w-72",
		cell: (row) => <TitleCell row={row} />,
		csv: (row) => titleText(row),
	},
	{
		id: "reason",
		header: m.marquee_admin_col_reason,
		cellClassName: "max-w-96 whitespace-normal",
		cell: (row) => row.reason,
		csv: (row) => row.reason,
	},
	{
		id: "by",
		header: m.marquee_admin_col_blocked_by,
		hideable: true,
		cell: (row) => row.blockedBy ?? <span className="text-muted-foreground">{m.marquee_admin_nobody()}</span>,
		csv: (row) => row.blockedBy ?? "",
	},
	{
		id: "created",
		header: m.marquee_admin_col_blocked_at,
		sort: "created",
		hideable: true,
		cellClassName: "whitespace-nowrap text-muted-foreground text-sm",
		cell: (row) => formatDateTime(row.createdAt),
		csv: (row) => row.createdAt,
	},
];

const filters = defineFilters<MarqueeTakedownSearch>([
	textChip("q", m.crud_search),
	choiceChip("media", m.marquee_admin_filter_media, mediaFilterLabel),
]);

function BlockTitleButton() {
	return (
		<NewButton to="/admin/marquee/titles/new" permission="marquee:moderate">
			{m.marquee_admin_takedown_new()}
		</NewButton>
	);
}

export function MarqueeTakedownsPending() {
	return (
		<CrudListPending
			tableId={MARQUEE_TAKEDOWNS_TABLE_ID}
			title={m.marquee_admin_takedowns_title()}
			description={m.marquee_admin_takedowns_description()}
			actions={<BlockTitleButton />}
			columns={columns.length}
		/>
	);
}

/**
 * /admin/marquee/titles (PLAN Task 65, decision 0237): the takedowns. A blocked title is
 * Marquee's 404 and leaves every list, from every entry point; "Unblock" brings it back.
 */
export function MarqueeTakedownsPage() {
	const search = route.useSearch();
	const list = useListPage({ tableId: MARQUEE_TAKEDOWNS_TABLE_ID, search, query: marqueeTakedownsQueryOptions });
	const collection = useCrudCollection(marqueeTakedownRows);
	const unblock = useCrudMutation(marqueeAdminMutations.unblockTitles(), {
		invalidate: [marqueeAdminKeys.takedowns()],
		optimistic: (ids) => deleteRows(collection, ids),
	});

	return (
		<CrudListPage
			title={m.marquee_admin_takedowns_title()}
			description={m.marquee_admin_takedowns_description()}
			actions={<BlockTitleButton />}
			tableId={MARQUEE_TAKEDOWNS_TABLE_ID}
			list={list}
			collection={collection}
			columns={columns}
			getRowLabel={titleText}
			search={search}
			filters={{
				controls: (
					<>
						<SearchFilter label={m.crud_search()} value={search.q} placeholder={m.marquee_admin_takedowns_search()} />
						<SelectFilter
							name="media"
							label={m.marquee_admin_filter_media()}
							value={search.media}
							options={MARQUEE_MEDIA_FILTERS.map((media) => ({ value: media, label: mediaFilterLabel(media) }))}
						/>
					</>
				),
				...filters.applied(search),
			}}
			remove={{
				permission: "marquee:moderate",
				run: (ids) => unblock.mutateAsync(ids),
				description: m.marquee_admin_takedown_unblock_body,
			}}
			empty={{
				description: m.marquee_admin_takedowns_empty(),
				filtered: m.marquee_admin_empty_filtered(),
				action: <BlockTitleButton />,
			}}
			exportName="marquee-takedowns"
			data-testid="marquee-takedowns-table"
		/>
	);
}
