import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi, Link, linkOptions } from "@tanstack/react-router";
import { ArrowDownUpIcon, PlusIcon } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { CrudListPage, CrudListPending } from "@/components/crud/crud-list-page";
import { RecordLink } from "@/components/crud/record-link";
import { useCrudCollection } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { StatusOf } from "@/components/data-display/status-badge";
import type { DataTableColumn, RowAction } from "@/components/data-table";
import { Button } from "@/components/ui/button";
import { useCan } from "@/hooks/use-can";
import { deleteRows } from "@/lib/crud/collection";
import { isoDateInstant } from "@/lib/i18n/date-only";
import { formatDate, formatNumber } from "@/lib/i18n/intl";
import { localizedValue } from "@/lib/i18n/localized";
import { m } from "@/paraglide/messages";
import type { MarqueePage } from "../../../search";
import { marqueeBillboardRows } from "../../collection";
import { PageNav } from "../../components/segment-nav";
import { titleText } from "../../components/title-cell";
import { marqueeAdminKeys } from "../../keys";
import { MEDIA_LABELS, SLOT_STATES } from "../../labels";
import { marqueeAdminMutations, marqueeBillboardsQueryOptions } from "../../queries";
import type { AdminBillboard } from "../../schema";

// Opens on click: its dnd-kit list loads with it, not with the page (0168).
const ReorderBillboardDialog = lazy(() =>
	import("./billboard-reorder-dialog").then((module) => ({ default: module.ReorderBillboardDialog })),
);

const route = getRouteApi("/_admin/admin/marquee/billboard/");

const BILLBOARD_TABLE_ID = "marquee-billboard";

const day = (value: string) => formatDate(isoDateInstant(value), { dateStyle: "medium" });

/** "4 Nov 2026 – 11 Nov 2026"; an open end says so. */
const dates = (row: AdminBillboard) => {
	if (!row.startsOn && !row.endsOn) return m.marquee_admin_billboard_always();
	if (!row.endsOn) return m.marquee_admin_billboard_from({ date: day(row.startsOn) });
	if (!row.startsOn) return m.marquee_admin_billboard_until({ date: day(row.endsOn) });
	return `${day(row.startsOn)} – ${day(row.endsOn)}`;
};

const columns: ReadonlyArray<DataTableColumn<AdminBillboard>> = [
	{
		id: "title",
		header: m.marquee_admin_col_title,
		cellClassName: "max-w-80",
		cell: (row) => (
			<RecordLink
				link={{ to: "/admin/marquee/billboard/$id", params: { id: row.id } }}
				permission="marquee:curate"
				detail={`${MEDIA_LABELS[row.media]()} · TMDB ${formatNumber(row.tmdbId, { useGrouping: false })}`}
			>
				{titleText(row)}
			</RecordLink>
		),
		csv: (row) => titleText(row),
	},
	{
		id: "state",
		header: m.marquee_admin_col_state,
		cell: (row) => <StatusOf status={row.state} map={SLOT_STATES} />,
		csv: (row) => SLOT_STATES[row.state].label(),
	},
	{
		id: "dates",
		header: m.marquee_admin_col_dates,
		cellClassName: "whitespace-nowrap text-muted-foreground text-sm",
		cell: dates,
		csv: dates,
	},
	{
		id: "tagline",
		header: m.marquee_admin_billboard_tagline,
		hideable: true,
		cellClassName: "max-w-72 truncate text-muted-foreground text-sm",
		cell: (row) => localizedValue(row.tagline) || m.marquee_admin_billboard_tagline_tmdb(),
		csv: (row) => row.tagline.en,
	},
];

/** "New slot", starting on the page being looked at. */
function NewSlotButton({ page }: { page: MarqueePage }) {
	if (!useCan("marquee:curate")) return null;
	return (
		<Button asChild>
			<Link to="/admin/marquee/billboard/new" search={{ page }}>
				<PlusIcon aria-hidden />
				{m.marquee_admin_billboard_new()}
			</Link>
		</Button>
	);
}

export function MarqueeBillboardPending() {
	return (
		<CrudListPending
			tableId={BILLBOARD_TABLE_ID}
			title={m.marquee_admin_billboard_title()}
			description={m.marquee_admin_billboard_description()}
			columns={columns.length}
		/>
	);
}

/**
 * /admin/marquee/billboard (PLAN Task 69, decision 0242): a page's slots in order, each with
 * its dates. Live slots lead that page's billboard; the page's rail fills what's left.
 */
export function MarqueeBillboardPage() {
	const { page } = route.useSearch();
	const { data } = useSuspenseQuery(marqueeBillboardsQueryOptions());
	const rows = data.filter((row) => row.page === page);
	const canCurate = useCan("marquee:curate");
	const [reordering, setReordering] = useState(false);
	const collection = useCrudCollection(marqueeBillboardRows);
	const remove = useCrudMutation(marqueeAdminMutations.deleteBillboards(), {
		invalidate: [marqueeAdminKeys.all],
		optimistic: (ids) => deleteRows(collection, ids),
	});
	const rowActions = (row: AdminBillboard): RowAction[] => [
		{
			id: "edit",
			label: m.crud_edit(),
			permission: "marquee:curate",
			render: (label) => (
				<Link to="/admin/marquee/billboard/$id" params={{ id: row.id }}>
					{label}
				</Link>
			),
		},
	];
	return (
		<CrudListPage
			title={m.marquee_admin_billboard_title()}
			description={m.marquee_admin_billboard_description()}
			actions={
				<>
					{canCurate && rows.length > 1 ? (
						<Button variant="outline" onClick={() => setReordering(true)} data-testid="marquee-billboard-reorder">
							<ArrowDownUpIcon aria-hidden />
							{m.marquee_admin_sources_reorder()}
						</Button>
					) : null}
					<NewSlotButton page={page} />
				</>
			}
			notice={
				<PageNav
					label={m.marquee_admin_page_nav()}
					current={page}
					link={(value) => linkOptions({ to: "/admin/marquee/billboard", search: { page: value } })}
				/>
			}
			tableId={BILLBOARD_TABLE_ID}
			list={{ rows }}
			collection={collection}
			columns={columns}
			getRowLabel={titleText}
			rowActions={rowActions}
			remove={{
				permission: "marquee:curate",
				run: (ids) => remove.mutateAsync(ids),
				description: m.marquee_admin_billboard_delete_body,
			}}
			empty={{ description: m.marquee_admin_billboard_empty(), action: <NewSlotButton page={page} /> }}
			exportName="marquee-billboard"
			data-testid="marquee-billboard-table"
		>
			{reordering ? (
				<Suspense fallback={null}>
					<ReorderBillboardDialog page={page} slots={rows} onClose={() => setReordering(false)} />
				</Suspense>
			) : null}
		</CrudListPage>
	);
}
