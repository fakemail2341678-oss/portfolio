import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowDownUpIcon } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { toast } from "sonner";
import { CrudListPage, CrudListPending } from "@/components/crud/crud-list-page";
import { NewButton } from "@/components/crud/new-button";
import { RecordLink } from "@/components/crud/record-link";
import { useCrudCollection } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { StatusBadge } from "@/components/data-display/status-badge";
import type { DataTableColumn, RowAction } from "@/components/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCan } from "@/hooks/use-can";
import { deleteRows, updateRows } from "@/lib/crud/collection";
import { formatDateTime, formatNumber } from "@/lib/i18n/intl";
import { localizedValue } from "@/lib/i18n/localized";
import { m } from "@/paraglide/messages";
import { marqueeSourceRows } from "../../collection";
import { marqueeAdminKeys } from "../../keys";
import { ADAPTER_LABELS, SANDBOX_LABELS } from "../../labels";
import { marqueeAdminMutations, marqueeSourcesQueryOptions } from "../../queries";
import type { AdminSource } from "../../schema";
import { PlaybackSwitch } from "../../settings/components/playback-switch";
import { SourceOrderSwitch } from "./source-order-switch";

// Opens on click: its dnd-kit list loads with it, not with the page (0168).
const ReorderSourcesDialog = lazy(() =>
	import("./source-reorder-dialog").then((module) => ({ default: module.ReorderSourcesDialog })),
);

const SOURCES_TABLE_ID = "marquee-sources";

const name = (row: AdminSource) => localizedValue(row.name);

const muted = (text: string) => <span className="text-muted-foreground">{text}</span>;
const dash = () => muted("—");

/** A measured value, or a dash when nothing measured it. */
const measured = <T,>(value: T | null | undefined, show: (value: T) => string) =>
	value === null || value === undefined ? dash() : show(value);

const percent = (value: number) => formatNumber(value, { style: "percent", maximumFractionDigits: 1 });
const decimal = (value: number, digits = 1) => formatNumber(value, { maximumFractionDigits: digits });
const qualityText = (height: number) =>
	m.marquee_admin_quality_value({ height: formatNumber(height, { useGrouping: false }) });

const columns: ReadonlyArray<DataTableColumn<AdminSource>> = [
	{
		id: "position",
		header: m.marquee_admin_col_position,
		headClassName: "w-12",
		cellClassName: "text-muted-foreground tabular-nums",
		cell: (row) => formatNumber(row.position + 1),
	},
	{
		id: "rank",
		header: m.marquee_admin_col_rank,
		headClassName: "w-16",
		cellClassName: "tabular-nums",
		cell: (row) => (row.rank === null ? dash() : formatNumber(row.rank + 1)),
		csv: (row) => (row.rank === null ? "" : row.rank + 1),
	},
	{
		id: "name",
		header: m.marquee_admin_col_name,
		cell: (row) => (
			<RecordLink
				link={{ to: "/admin/marquee/sources/$id", params: { id: row.id } }}
				permission="marquee:configure"
				detail={ADAPTER_LABELS[row.adapter]()}
			>
				{name(row)}
			</RecordLink>
		),
		csv: (row) => row.name.en,
	},
	{
		id: "state",
		header: m.marquee_admin_col_state,
		cell: (row) => (
			<div className="flex flex-wrap gap-1">
				<StatusBadge tone={row.enabled ? "success" : "neutral"}>
					{row.enabled ? m.marquee_admin_source_enabled() : m.marquee_admin_source_disabled()}
				</StatusBadge>
				{row.pinned ? <StatusBadge tone="info">{m.marquee_admin_source_pinned()}</StatusBadge> : null}
			</div>
		),
		csv: (row) => (row.enabled ? "enabled" : "disabled"),
	},
	{
		id: "score",
		header: m.marquee_admin_col_score,
		cellClassName: "whitespace-nowrap tabular-nums",
		cell: (row) =>
			row.standing?.score === null || row.standing?.score === undefined ? (
				muted(m.marquee_admin_score_none())
			) : (
				<span className="flex flex-col">
					<span>{decimal(row.standing.score, 2)}</span>
					{row.standing.from === "probe" ? (
						<span className="text-muted-foreground text-xs">{m.marquee_admin_score_from_probe()}</span>
					) : null}
				</span>
			),
		csv: (row) => row.standing?.score ?? "",
	},
	{
		id: "plays",
		header: m.marquee_admin_col_plays,
		hideable: true,
		cellClassName: "tabular-nums",
		cell: (row) => formatNumber(row.standing?.plays ?? 0),
		csv: (row) => row.standing?.plays ?? 0,
	},
	{
		id: "failures",
		header: m.marquee_admin_col_failures,
		hideable: true,
		cellClassName: "tabular-nums",
		cell: (row) => measured(row.standing?.failureRate, percent),
		csv: (row) => row.standing?.failureRate ?? "",
	},
	{
		id: "start",
		header: m.marquee_admin_col_start,
		hideable: true,
		cellClassName: "whitespace-nowrap tabular-nums",
		cell: (row) =>
			measured(row.standing?.startMedianMs, (ms) => m.marquee_admin_start_seconds({ seconds: decimal(ms / 1000) })),
		csv: (row) => row.standing?.startMedianMs ?? "",
	},
	{
		id: "stalls",
		header: m.marquee_admin_col_stalls,
		hideable: true,
		cellClassName: "whitespace-nowrap tabular-nums",
		cell: (row) =>
			measured(row.standing?.stallPerMinute, (value) => m.marquee_admin_stalls_per_minute({ seconds: decimal(value) })),
		csv: (row) => row.standing?.stallPerMinute ?? "",
	},
	{
		id: "quality",
		header: m.marquee_admin_col_quality,
		hideable: true,
		cellClassName: "whitespace-nowrap",
		cell: (row) =>
			row.height === null ? (
				dash()
			) : (
				<span className="flex flex-col">
					<span className="tabular-nums">{qualityText(row.height)}</span>
					<span className="text-muted-foreground text-xs">
						{row.heightFrom === "admin" ? m.marquee_admin_quality_from_admin() : m.marquee_admin_quality_from_probe()}
					</span>
				</span>
			),
		csv: (row) => row.height ?? "",
	},
	{
		id: "popups",
		header: m.marquee_admin_col_popups,
		hideable: true,
		cellClassName: "whitespace-nowrap tabular-nums",
		cell: (row) =>
			measured(row.standing?.popupsPerClick, (value) => m.marquee_admin_popups_per_click({ count: decimal(value, 2) })),
		csv: (row) => row.standing?.popupsPerClick ?? "",
	},
	{
		id: "probe",
		header: m.marquee_admin_col_probe,
		hideable: true,
		cellClassName: "whitespace-nowrap",
		cell: (row) =>
			row.standing?.probedAt ? formatDateTime(row.standing.probedAt) : muted(m.marquee_admin_probe_never()),
		csv: (row) => row.standing?.probedAt ?? "",
	},
	{
		id: "group",
		header: m.marquee_admin_col_group,
		hideable: true,
		defaultHidden: true,
		cell: (row) => row.cdnGroup || <span className="text-muted-foreground">{m.marquee_admin_group_own()}</span>,
		csv: (row) => row.cdnGroup,
	},
	{
		id: "player",
		header: m.marquee_admin_col_player,
		hideable: true,
		defaultHidden: true,
		cell: (row) => (
			<div className="flex max-w-64 flex-wrap gap-1">
				{row.adaptiveNow ? <Badge variant="outline">{m.marquee_admin_source_adaptive()}</Badge> : null}
				{row.needsClick ? <Badge variant="outline">{m.marquee_admin_source_needs_click()}</Badge> : null}
				{row.autoFallback ? null : <Badge variant="outline">{m.marquee_admin_source_no_fallback()}</Badge>}
				{row.sandbox === "none" ? null : (
					<Badge variant="outline">{m.marquee_admin_source_sandbox({ sandbox: SANDBOX_LABELS[row.sandbox]() })}</Badge>
				)}
			</div>
		),
	},
	{
		id: "reports",
		header: m.marquee_admin_col_reports,
		hideable: true,
		cellClassName: "whitespace-nowrap tabular-nums",
		cell: (row) =>
			row.openReports === 0 ? (
				<span className="text-muted-foreground">{formatNumber(0)}</span>
			) : (
				<Link
					to="/admin/marquee/reports"
					search={{ source: row.id }}
					className="underline-offset-4 hover:underline"
					aria-label={m.marquee_admin_source_reports_link({
						count: formatNumber(row.openReports),
						ads: formatNumber(row.adsReports),
						name: name(row),
					})}
				>
					{m.marquee_admin_source_reports({ count: formatNumber(row.openReports), ads: formatNumber(row.adsReports) })}
				</Link>
			),
		csv: (row) => row.openReports,
	},
];

/** "New source", for admins who may configure Marquee. */
function NewSourceButton() {
	return (
		<NewButton to="/admin/marquee/sources/new" permission="marquee:configure">
			{m.marquee_admin_source_new()}
		</NewButton>
	);
}

/** The list's pendingComponent: its header and a table skeleton. */
export function MarqueeSourcesPending() {
	return (
		<CrudListPending
			tableId={SOURCES_TABLE_ID}
			title={m.marquee_admin_sources_title()}
			description={m.marquee_admin_sources_description()}
			actions={<NewSourceButton />}
			columns={columns.length}
		/>
	);
}

/**
 * /admin/marquee/sources (PLAN Tasks 65 and 65a, decisions 0237 and 0238): the rows the
 * watch page plays from, in the admin's order, each with its place in today's order and
 * its latest standing, under the kill switch and the order's mode. Enabling, pinning and
 * deleting show at once and roll back if the server refuses; "Reorder" sets the order.
 */
export function MarqueeSourcesPage() {
	const { data: rows } = useSuspenseQuery(marqueeSourcesQueryOptions());
	const canConfigure = useCan("marquee:configure");
	const [reordering, setReordering] = useState(false);
	const collection = useCrudCollection(marqueeSourceRows);

	const remove = useCrudMutation(marqueeAdminMutations.deleteSources(), {
		invalidate: [marqueeAdminKeys.all],
		optimistic: (ids) => deleteRows(collection, ids),
	});
	const setState = useCrudMutation(marqueeAdminMutations.setSourceState(), {
		invalidate: [marqueeAdminKeys.all],
		optimistic: ({ id, enabled, pinned }) =>
			updateRows(collection, [id], (row) => {
				if (enabled !== undefined) row.enabled = enabled;
				if (pinned !== undefined) row.pinned = pinned;
			}),
	});
	const change = (row: AdminSource, state: { enabled?: boolean; pinned?: boolean }, done: () => string) =>
		setState.mutate({ id: row.id, ...state }, { onSuccess: () => toast.success(done()) });

	const rowActions = (row: AdminSource): RowAction[] => [
		{
			id: "edit",
			label: m.crud_edit(),
			permission: "marquee:configure",
			render: (label) => (
				<Link to="/admin/marquee/sources/$id" params={{ id: row.id }}>
					{label}
				</Link>
			),
		},
		{
			id: "lab",
			label: m.marquee_admin_source_test(),
			permission: "marquee:configure",
			render: (label) => (
				<Link to="/admin/marquee/player-lab" search={{ source: row.id }}>
					{label}
				</Link>
			),
		},
		{
			id: "enable",
			label: row.enabled ? m.marquee_admin_source_disable() : m.marquee_admin_source_enable(),
			permission: "marquee:configure",
			separated: true,
			onSelect: () =>
				change(row, { enabled: !row.enabled }, () =>
					row.enabled
						? m.marquee_admin_source_disabled_toast({ name: name(row) })
						: m.marquee_admin_source_enabled_toast({ name: name(row) }),
				),
		},
		{
			id: "pin",
			label: row.pinned ? m.marquee_admin_source_unpin() : m.marquee_admin_source_pin(),
			permission: "marquee:configure",
			onSelect: () =>
				change(row, { pinned: !row.pinned }, () =>
					row.pinned
						? m.marquee_admin_source_unpinned_toast({ name: name(row) })
						: m.marquee_admin_source_pinned_toast({ name: name(row) }),
				),
		},
	];

	const actions = (
		<>
			{canConfigure && rows.length > 1 ? (
				<Button variant="outline" onClick={() => setReordering(true)} data-testid="marquee-sources-reorder">
					<ArrowDownUpIcon aria-hidden />
					{m.marquee_admin_sources_reorder()}
				</Button>
			) : null}
			<NewSourceButton />
		</>
	);

	return (
		<CrudListPage
			title={m.marquee_admin_sources_title()}
			description={m.marquee_admin_sources_description()}
			actions={actions}
			notice={
				<div className="grid gap-3 lg:grid-cols-2">
					<PlaybackSwitch />
					<SourceOrderSwitch />
				</div>
			}
			tableId={SOURCES_TABLE_ID}
			list={{ rows }}
			collection={collection}
			columns={columns}
			getRowLabel={name}
			rowActions={rowActions}
			remove={{
				permission: "marquee:configure",
				run: (ids) => remove.mutateAsync(ids),
				description: m.marquee_admin_source_delete_body,
			}}
			empty={{ description: m.marquee_admin_sources_empty(), action: <NewSourceButton /> }}
			exportName="marquee-sources"
			data-testid="marquee-sources-table"
		>
			{reordering ? (
				<Suspense fallback={null}>
					<ReorderSourcesDialog sources={rows} onClose={() => setReordering(false)} />
				</Suspense>
			) : null}
		</CrudListPage>
	);
}
