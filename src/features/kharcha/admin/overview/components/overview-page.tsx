import { useSuspenseQuery } from "@tanstack/react-query";
import { HandCoinsIcon, MailIcon, ReceiptIcon, UserRoundIcon, UsersIcon } from "lucide-react";
import { BarChart, LineChart } from "@/components/charts";
import { StatCard } from "@/components/data-display/stat-card";
import { Page, PageHeader } from "@/components/page/page";
import { PageSection, StatGrid } from "@/components/page/page-section";
import { formatDayMonth, formatNumber } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { KHARCHA_NAME } from "../../../lib/brand";
import { kharchaOverviewQueryOptions } from "../../queries";

/**
 * /admin/kharcha (PLAN Task 96, decision 0290): how Kharcha is used, in counts only (0186).
 * People with data and active over 7 and 30 days, then the last 30 days: what was made a
 * day, invites sent and taken, and guests trying it.
 */
export function KharchaOverviewPage() {
	const { data } = useSuspenseQuery(kharchaOverviewQueryOptions());
	const days = data.days.map((row) => ({ ...row, day: formatDayMonth(row.day) }));
	const { totals } = data;
	return (
		<Page width="full" data-testid="kharcha-admin-overview">
			<PageHeader title={KHARCHA_NAME} description={m.kharcha_admin_overview_description()} />
			<PageSection title={m.kharcha_admin_overview_people()} hideTitle>
				<StatGrid>
					<StatCard
						label={m.kharcha_admin_stat_people()}
						value={data.people}
						icon={UserRoundIcon}
						hint={m.kharcha_admin_stat_people_hint({ count: formatNumber(totals.people) })}
					/>
					<StatCard
						label={m.kharcha_admin_stat_active_week()}
						value={data.active.week}
						icon={UsersIcon}
						trend={data.days.slice(-7).map((row) => row.active)}
					/>
					<StatCard
						label={m.kharcha_admin_stat_active_month()}
						value={data.active.month}
						icon={UsersIcon}
						trend={data.days.map((row) => row.active)}
					/>
					<StatCard
						label={m.kharcha_admin_stat_guests()}
						value={totals.guests}
						icon={UserRoundIcon}
						trend={data.days.map((row) => row.guests)}
					/>
				</StatGrid>
			</PageSection>
			<PageSection title={m.kharcha_admin_overview_month()} hideTitle>
				<StatGrid>
					<StatCard
						label={m.kharcha_admin_stat_expenses()}
						value={totals.expenses}
						icon={ReceiptIcon}
						hint={m.kharcha_admin_stat_receipts_hint({ count: formatNumber(totals.receipts) })}
					/>
					<StatCard label={m.kharcha_admin_stat_payments()} value={totals.payments} icon={HandCoinsIcon} />
					<StatCard label={m.kharcha_admin_stat_groups()} value={totals.groups} icon={UsersIcon} />
					<StatCard
						label={m.kharcha_admin_stat_invites()}
						value={totals.invitesSent}
						icon={MailIcon}
						hint={m.kharcha_admin_stat_invites_hint({ count: formatNumber(totals.invitesAccepted) })}
						to="/admin/kharcha/senders"
					/>
				</StatGrid>
			</PageSection>
			<div className="grid gap-4 lg:grid-cols-2">
				<PageSection title={m.kharcha_admin_overview_made_title()} panel>
					<BarChart
						stacked
						label={m.kharcha_admin_overview_made_label()}
						data={days}
						index="day"
						series={[
							{ key: "expenses", label: m.kharcha_admin_series_expenses() },
							{ key: "payments", label: m.kharcha_admin_series_payments() },
						]}
					/>
				</PageSection>
				<PageSection title={m.kharcha_admin_overview_active_title()} panel>
					<LineChart
						label={m.kharcha_admin_overview_active_label()}
						data={days}
						index="day"
						series={[
							{ key: "active", label: m.kharcha_admin_series_active() },
							{ key: "guests", label: m.kharcha_admin_series_guests() },
						]}
					/>
				</PageSection>
				<PageSection title={m.kharcha_admin_overview_groups_title()} panel>
					<BarChart
						label={m.kharcha_admin_overview_groups_label()}
						data={days}
						index="day"
						series={[
							{ key: "groups", label: m.kharcha_admin_series_groups() },
							{ key: "receipts", label: m.kharcha_admin_series_receipts() },
						]}
					/>
				</PageSection>
				<PageSection title={m.kharcha_admin_overview_invites_title()} panel>
					<LineChart
						label={m.kharcha_admin_overview_invites_label()}
						data={days}
						index="day"
						series={[
							{ key: "invitesSent", label: m.kharcha_admin_series_sent() },
							{ key: "invitesAccepted", label: m.kharcha_admin_series_accepted() },
						]}
					/>
				</PageSection>
			</div>
		</Page>
	);
}
