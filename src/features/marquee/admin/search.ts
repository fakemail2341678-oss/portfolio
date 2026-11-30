import { z } from "zod";
import { listSchema } from "@/lib/crud/schema";
import { enumParam } from "@/lib/list/params";
import { MARQUEE_HUBS } from "../search";

/**
 * The URL contract of Marquee's admin lists (PLAN Task 65). Route files import from here,
 * never from ./schema.ts (decision 0151).
 */

export const MARQUEE_MEDIA_FILTERS = ["all", "movie", "tv"] as const;
export type MarqueeMediaFilter = (typeof MARQUEE_MEDIA_FILTERS)[number];

/** /admin/marquee/titles: the takedowns, newest first. */
export const marqueeTakedownList = listSchema({
	sorts: ["-created", "created"],
	filters: { media: enumParam(MARQUEE_MEDIA_FILTERS, "all") },
});
export type MarqueeTakedownSearch = z.output<typeof marqueeTakedownList.search>;
export type MarqueeTakedownListInput = z.output<typeof marqueeTakedownList.input>;

export const MARQUEE_REPORT_STATUS_FILTERS = ["open", "resolved", "dismissed", "all"] as const;
export type MarqueeReportStatusFilter = (typeof MARQUEE_REPORT_STATUS_FILTERS)[number];
export const MARQUEE_REPORT_KIND_FILTERS = [
	"all",
	"not-playing",
	"wrong-title",
	"quality",
	"audio-subtitles",
	"ads",
	"other",
] as const;
export type MarqueeReportKindFilter = (typeof MARQUEE_REPORT_KIND_FILTERS)[number];

/** A source's id, or every source. */
const sourceParam = () =>
	z
		.union([z.literal("all"), z.uuid()])
		.default("all")
		.catch("all");

/** /admin/marquee/reports: the open ones first by default, newest first. */
export const marqueeReportList = listSchema({
	sorts: ["-created", "created"],
	filters: {
		status: enumParam(MARQUEE_REPORT_STATUS_FILTERS, "open"),
		kind: enumParam(MARQUEE_REPORT_KIND_FILTERS, "all"),
		source: sourceParam(),
	},
});
export type MarqueeReportSearch = z.output<typeof marqueeReportList.search>;
export type MarqueeReportListInput = z.output<typeof marqueeReportList.input>;

/** /admin/marquee/player-lab: `?source=` picks a row ("Test in the lab" on the sources page). */
export const playerLabSearch = z.object({ source: z.uuid().optional().catch(undefined) });

/** /admin/marquee: the window the overview's figures cover. */
export const MARQUEE_OVERVIEW_RANGES = ["today", "7d", "30d"] as const;
export type MarqueeOverviewRange = (typeof MARQUEE_OVERVIEW_RANGES)[number];
export const marqueeOverviewSearch = z.object({ range: enumParam(MARQUEE_OVERVIEW_RANGES, "7d") });

/** /admin/marquee/billboard and /layout: the page whose slots or rails are shown. */
export const MARQUEE_PAGES = ["home", ...MARQUEE_HUBS] as const;
export const marqueePageSearch = z.object({ page: enumParam(MARQUEE_PAGES, "home") });

/** The tables' preference keys (hidden columns, page size), for the routes and the pages. */
export const MARQUEE_TAKEDOWNS_TABLE_ID = "marquee-takedowns";
export const MARQUEE_REPORTS_TABLE_ID = "marquee-reports";
