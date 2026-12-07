import { defineStatuses } from "@/components/data-display/status-badge";
import { m } from "@/paraglide/messages";
import type { MarqueeReportKind, MarqueeReportStatus } from "../player/lib/playback";
import type { MarqueePage } from "../search";
import type { LabSandbox, MarqueeAdminMedia, SOURCE_ADAPTERS, SOURCE_ADAPTIVE } from "./schema";
import type { MarqueeReportKindFilter, MarqueeReportStatusFilter } from "./search";

/** Localized names of Marquee's admin values, read at render time. */

export const ADAPTER_LABELS: Readonly<Record<(typeof SOURCE_ADAPTERS)[number], () => string>> = {
	viduki: m.marquee_admin_adapter_viduki,
	marquee: m.marquee_admin_adapter_marquee,
	none: m.marquee_admin_adapter_none,
};

export const SANDBOX_LABELS: Readonly<Record<LabSandbox, () => string>> = {
	none: m.marquee_admin_sandbox_none,
	popups: m.marquee_admin_sandbox_popups,
	strict: m.marquee_admin_sandbox_strict,
};

/** The admin's word on an adaptive stream, or the probe's (decision 0238). */
export const ADAPTIVE_LABELS: Readonly<Record<(typeof SOURCE_ADAPTIVE)[number], () => string>> = {
	probe: m.marquee_admin_source_from_probe,
	yes: m.marquee_admin_source_adaptive_yes,
	no: m.marquee_admin_source_adaptive_no,
};

export const MEDIA_LABELS: Readonly<Record<MarqueeAdminMedia, () => string>> = {
	movie: m.marquee_lab_media_movie,
	tv: m.marquee_lab_media_tv,
};

/** The pages a billboard slot or a layout belongs to. */
export const PAGE_LABELS: Readonly<Record<MarqueePage, () => string>> = {
	home: m.marquee_nav_home,
	movies: m.marquee_hub_movies,
	series: m.marquee_hub_series,
	anime: m.marquee_hub_anime,
};

export const SLOT_STATES = defineStatuses({
	live: { label: m.marquee_admin_slot_live, tone: "success" },
	scheduled: { label: m.marquee_admin_slot_scheduled, tone: "info" },
	ended: { label: m.marquee_admin_slot_ended, tone: "neutral" },
});

export const REPORT_KIND_LABELS: Readonly<Record<MarqueeReportKind, () => string>> = {
	"not-playing": m.marquee_report_not_playing,
	"wrong-title": m.marquee_report_wrong_title,
	quality: m.marquee_report_quality,
	"audio-subtitles": m.marquee_report_audio,
	ads: m.marquee_report_ads,
	other: m.marquee_report_other,
};

export const REPORT_KIND_FILTER_LABELS: Readonly<Record<MarqueeReportKindFilter, () => string>> = {
	all: m.marquee_admin_filter_all,
	...REPORT_KIND_LABELS,
};

export const REPORT_STATUS_LABELS: Readonly<Record<MarqueeReportStatus, () => string>> = {
	open: m.marquee_admin_report_open,
	resolved: m.marquee_admin_report_resolved,
	dismissed: m.marquee_admin_report_dismissed,
};

export const REPORT_STATUS_FILTER_LABELS: Readonly<Record<MarqueeReportStatusFilter, () => string>> = {
	all: m.marquee_admin_filter_all,
	...REPORT_STATUS_LABELS,
};

export const REPORT_STATUS = defineStatuses<MarqueeReportStatus>({
	open: { tone: "warning", label: m.marquee_admin_report_open },
	resolved: { tone: "success", label: m.marquee_admin_report_resolved },
	dismissed: { tone: "neutral", label: m.marquee_admin_report_dismissed },
});
