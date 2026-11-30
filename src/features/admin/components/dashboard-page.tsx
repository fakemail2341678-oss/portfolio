import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
	ArrowRightIcon,
	CircleCheckIcon,
	DatabaseIcon,
	ScrollTextIcon,
	ShieldCheckIcon,
	UsersIcon,
} from "lucide-react";
import { ActivityFeed } from "@/components/data-display/activity-feed";
import { StatCard } from "@/components/data-display/stat-card";
import { EmptyState } from "@/components/page/empty-state";
import { Page, PageHeader } from "@/components/page/page";
import { PageSection, StatGrid } from "@/components/page/page-section";
import { Button } from "@/components/ui/button";
import { permittedCommands } from "@/features/admin/commands";
import { ADMIN_ATTENTION } from "@/features/admin/lib/attention";
import type { Dashboard as DashboardData } from "@/features/admin/lib/dashboard";
import { dashboardQueryOptions } from "@/features/admin/queries";
import { AUDIT_ACTION_LABELS } from "@/features/audit/labels";
import { usePermissions } from "@/hooks/use-can";
import { formatNumber } from "@/lib/i18n/intl";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";

/**
 * The admin home (decision 0320), in the order an admin needs it: what is waiting for
 * them (each count links to where it is dealt with), the totals of the sections they may
 * read, then the latest audit events beside the actions they may run.
 * Every number comes from one server function (getDashboard), loaded before the page
 * renders; each part shows only with its permission.
 */
export function Dashboard() {
	const { data } = useSuspenseQuery(dashboardQueryOptions());
	const permissions = usePermissions();
	const hasStats = Boolean(data.testCrud || data.users || data.roles);
	return (
		<Page width="full">
			<PageHeader title={m.admin_nav_dashboard()} description={m.admin_dashboard_description()} />
			{data.attention.length > 0 ? <Attention counts={data.attention} /> : null}
			{hasStats ? (
				<PageSection title={m.dashboard_stats_title()}>
					<StatGrid columns={3}>
						<Stats data={data} />
					</StatGrid>
				</PageSection>
			) : null}
			<div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
				{data.activity ? <Activity events={data.activity} now={data.generatedAt} /> : null}
				<QuickActions permissions={permissions} />
			</div>
		</Page>
	);
}

function Attention({ counts }: { counts: DashboardData["attention"] }) {
	const items = counts.flatMap(({ id, count }) => {
		const item = ADMIN_ATTENTION.find((entry) => entry.id === id);
		return item ? [{ ...item, count }] : [];
	});
	const clear = items.every((item) => item.count === 0);
	return (
		<PageSection
			title={m.dashboard_attention_title()}
			data-testid="dashboard-attention"
			actions={
				clear ? (
					<p className="flex items-center gap-1.5 text-caption text-muted-foreground">
						<CircleCheckIcon aria-hidden className="size-4 text-success" />
						{m.dashboard_attention_clear()}
					</p>
				) : null
			}
		>
			{/* A to-do list, not a row of totals: one compact row each, so a phone sees them all at once. */}
			<ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
				{items.map((item) => (
					<li key={item.id}>
						<Link
							to={item.to}
							className={cn(
								"flex h-full items-start gap-3 rounded-lg border bg-card p-3 shadow-xs outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
								item.count > 0 && "border-primary/40",
							)}
						>
							<item.icon
								aria-hidden
								className={cn("mt-0.5 size-4 shrink-0", item.count > 0 ? "text-primary" : "text-muted-foreground")}
							/>
							<span className="flex min-w-0 flex-1 flex-col">
								<span className="font-medium">{item.label()}</span>
								<span className="text-caption text-muted-foreground">{item.hint()}</span>
							</span>
							<span
								className={cn(
									"font-semibold text-heading tabular-nums",
									item.count > 0 ? "text-primary" : "text-muted-foreground",
								)}
							>
								{formatNumber(item.count)}
							</span>
						</Link>
					</li>
				))}
			</ul>
		</PageSection>
	);
}

function Stats({ data }: { data: DashboardData }) {
	const week = m.dashboard_this_week();
	return (
		<>
			{data.users ? (
				<StatCard
					label={m.admin_nav_users()}
					value={data.users.total}
					icon={UsersIcon}
					delta={{ value: data.users.recent, label: week }}
					hint={m.dashboard_users_hint({ banned: formatNumber(data.users.banned) })}
					to="/admin/users"
				/>
			) : null}
			{data.roles ? (
				<StatCard label={m.admin_nav_roles()} value={data.roles.total} icon={ShieldCheckIcon} to="/admin/roles" />
			) : null}
			{data.testCrud ? (
				<StatCard
					label={m.admin_nav_test_crud()}
					value={data.testCrud.total}
					icon={DatabaseIcon}
					delta={{ value: data.testCrud.recent, label: week }}
					hint={m.dashboard_test_crud_hint({
						published: formatNumber(data.testCrud.published),
						drafts: formatNumber(data.testCrud.draft),
					})}
					to="/admin/test-crud"
				/>
			) : null}
		</>
	);
}

function Activity({ events, now }: { events: NonNullable<DashboardData["activity"]>; now: string }) {
	return (
		<PageSection
			title={m.dashboard_activity_title()}
			panel
			actions={
				<Button asChild variant="link" size="sm" className="h-auto min-h-6 p-0">
					<Link to="/admin/audit">{m.dashboard_activity_all()}</Link>
				</Button>
			}
		>
			{events.length === 0 ? (
				<EmptyState icon={ScrollTextIcon} description={m.dashboard_activity_empty()} className="border-0 py-6" />
			) : (
				<ActivityFeed
					now={now}
					events={events.map((event) => ({
						id: event.id,
						actor: event.actor,
						action: AUDIT_ACTION_LABELS[event.action](),
						target: event.target.label ?? event.target.id,
						at: event.createdAt,
					}))}
				/>
			)}
		</PageSection>
	);
}

function QuickActions({ permissions }: { permissions: ReturnType<typeof usePermissions> }) {
	const commands = permittedCommands(permissions);
	return (
		<PageSection title={m.dashboard_actions_title()} panel>
			<ul className="-mx-2 flex flex-col gap-1">
				{commands.map((command) => (
					<li key={command.id}>
						<Button asChild variant="ghost" className="w-full justify-start">
							<Link to={command.to}>
								<command.icon aria-hidden className="text-primary" />
								{command.label()}
							</Link>
						</Button>
					</li>
				))}
				<li>
					<Button asChild variant="ghost" className="w-full justify-start">
						<Link to="/admin/settings/appearance">
							<ArrowRightIcon aria-hidden className="text-muted-foreground rtl:rotate-180" />
							{m.dashboard_action_appearance()}
						</Link>
					</Button>
				</li>
			</ul>
			<p className="text-caption text-muted-foreground">{m.dashboard_palette_hint()}</p>
		</PageSection>
	);
}
