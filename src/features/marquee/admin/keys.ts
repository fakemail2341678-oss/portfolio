import type { MarqueePage } from "../search";
import type { MarqueeOverviewRange, MarqueeReportListInput, MarqueeTakedownListInput } from "./search";

/** Marquee's admin reads, under one root so a write can refresh what it touched. */
const all = ["marquee-admin"] as const;

export const marqueeAdminKeys = {
	all,
	labSources: () => [...all, "lab-sources"] as const,
	labPlayer: () => [...all, "lab-player"] as const,
	sources: () => [...all, "sources", "list"] as const,
	source: (id: string) => [...all, "source", id] as const,
	takedowns: () => [...all, "takedowns"] as const,
	takedownList: (input: MarqueeTakedownListInput) => [...all, "takedowns", input] as const,
	reports: () => [...all, "reports"] as const,
	reportList: (input: MarqueeReportListInput) => [...all, "reports", input] as const,
	settings: () => [...all, "settings"] as const,
	overview: (range: MarqueeOverviewRange) => [...all, "overview", range] as const,
	billboards: () => [...all, "billboards", "list"] as const,
	billboard: (id: string) => [...all, "billboard", id] as const,
	collections: () => [...all, "collections", "list"] as const,
	collection: (id: string) => [...all, "collection", id] as const,
	layout: (page: MarqueePage) => [...all, "layout", page] as const,
};
