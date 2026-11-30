import { mutationOptions, queryOptions, skipToken } from "@tanstack/react-query";
import {
	createMarqueeBillboard,
	createMarqueeCollection,
	deleteMarqueeBillboards,
	deleteMarqueeCollections,
	getMarqueeAdminCollection,
	getMarqueeBillboard,
	getMarqueeLayout,
	listMarqueeBillboards,
	listMarqueeCollections,
	reorderMarqueeBillboards,
	setMarqueeLayout,
	updateMarqueeBillboard,
	updateMarqueeCollection,
} from "@/functions/marquee-admin/curation";
import { getMarqueeOverview } from "@/functions/marquee-admin/overview";
import { listMarqueeLabSources, previewMarqueeLabPlayer } from "@/functions/marquee-admin/player-lab";
import { listMarqueeReports, setMarqueeReportStatus } from "@/functions/marquee-admin/reports";
import {
	getMarqueeSettings,
	purgeMarqueeCache,
	setMarqueeAds,
	setMarqueePlayback,
	setMarqueeSourceOrder,
	updateMarqueeSettings,
} from "@/functions/marquee-admin/settings";
import {
	createMarqueeSource,
	deleteMarqueeSources,
	getMarqueeSource,
	listMarqueeSources,
	reorderMarqueeSources,
	setMarqueeSourceState,
	updateMarqueeSource,
} from "@/functions/marquee-admin/sources";
import { blockMarqueeTitle, listMarqueeTakedowns, unblockMarqueeTitles } from "@/functions/marquee-admin/titles";
import type { MarqueePage } from "../search";
import { marqueeAdminKeys } from "./keys";
import type {
	BillboardInput,
	CollectionInput,
	LabPlayerInput,
	LayoutInput,
	ReportStatusInput,
	SettingsInput,
	SourceInput,
	SourceStateInput,
	TakedownInput,
} from "./schema";
import type { MarqueeOverviewRange, MarqueeReportListInput, MarqueeTakedownListInput } from "./search";

/** Reads: loaders `ensureQuery` these (imported with `await import()`, 0194), components read them. */

export const marqueeLabSourcesQueryOptions = () =>
	queryOptions({ queryKey: marqueeAdminKeys.labSources(), queryFn: () => listMarqueeLabSources() });

/** One load of the lab's player: `load` counts the presses of Load, so loading the same input again is a new player. */
export const marqueeLabPlayerQueryOptions = (request: { input: LabPlayerInput; load: number } | null) =>
	queryOptions({
		queryKey: [...marqueeAdminKeys.labPlayer(), request],
		queryFn: request ? () => previewMarqueeLabPlayer({ data: request.input }) : skipToken,
		staleTime: Number.POSITIVE_INFINITY,
		gcTime: 0,
		retry: false,
	});

export const marqueeSourcesQueryOptions = () =>
	queryOptions({ queryKey: marqueeAdminKeys.sources(), queryFn: () => listMarqueeSources() });

export const marqueeSourceQueryOptions = (id: string) =>
	queryOptions({
		queryKey: marqueeAdminKeys.source(id),
		queryFn: () => getMarqueeSource({ data: { id } }),
		// The edit form's defaults must not change under the admin while editing.
		staleTime: Number.POSITIVE_INFINITY,
	});

export const marqueeTakedownsQueryOptions = (input: MarqueeTakedownListInput) =>
	queryOptions({
		queryKey: marqueeAdminKeys.takedownList(input),
		queryFn: () => listMarqueeTakedowns({ data: input }),
	});

export const marqueeReportsQueryOptions = (input: MarqueeReportListInput) =>
	queryOptions({ queryKey: marqueeAdminKeys.reportList(input), queryFn: () => listMarqueeReports({ data: input }) });

export const marqueeSettingsQueryOptions = () =>
	queryOptions({ queryKey: marqueeAdminKeys.settings(), queryFn: () => getMarqueeSettings() });

export const marqueeOverviewQueryOptions = (range: MarqueeOverviewRange) =>
	queryOptions({ queryKey: marqueeAdminKeys.overview(range), queryFn: () => getMarqueeOverview({ data: { range } }) });

export const marqueeBillboardsQueryOptions = () =>
	queryOptions({ queryKey: marqueeAdminKeys.billboards(), queryFn: () => listMarqueeBillboards() });

export const marqueeBillboardQueryOptions = (id: string) =>
	queryOptions({
		queryKey: marqueeAdminKeys.billboard(id),
		queryFn: () => getMarqueeBillboard({ data: { id } }),
		// The edit form's defaults must not change under the admin while editing.
		staleTime: Number.POSITIVE_INFINITY,
	});

export const marqueeCollectionsQueryOptions = () =>
	queryOptions({ queryKey: marqueeAdminKeys.collections(), queryFn: () => listMarqueeCollections() });

export const marqueeAdminCollectionQueryOptions = (id: string) =>
	queryOptions({
		queryKey: marqueeAdminKeys.collection(id),
		queryFn: () => getMarqueeAdminCollection({ data: { id } }),
		// The edit form's defaults must not change under the admin while editing.
		staleTime: Number.POSITIVE_INFINITY,
	});

export const marqueeLayoutQueryOptions = (page: MarqueePage) =>
	queryOptions({ queryKey: marqueeAdminKeys.layout(page), queryFn: () => getMarqueeLayout({ data: { page } }) });

/** Writes, keyed. useCrudMutation and useCrudForm add the rest. */
export const marqueeAdminMutations = {
	createSource: () =>
		mutationOptions({
			mutationKey: [...marqueeAdminKeys.sources(), "create"],
			mutationFn: (data: SourceInput) => createMarqueeSource({ data }),
		}),
	updateSource: () =>
		mutationOptions({
			mutationKey: [...marqueeAdminKeys.sources(), "update"],
			mutationFn: (data: SourceInput & { id: string; updatedAt: string }) => updateMarqueeSource({ data }),
		}),
	setSourceState: () =>
		mutationOptions({
			mutationKey: [...marqueeAdminKeys.sources(), "state"],
			mutationFn: (data: SourceStateInput) => setMarqueeSourceState({ data }),
		}),
	reorderSources: () =>
		mutationOptions({
			mutationKey: [...marqueeAdminKeys.sources(), "reorder"],
			mutationFn: (ids: string[]) => reorderMarqueeSources({ data: { ids } }),
		}),
	deleteSources: () =>
		mutationOptions({
			mutationKey: [...marqueeAdminKeys.sources(), "delete"],
			mutationFn: (ids: string[]) => deleteMarqueeSources({ data: { ids } }),
		}),
	blockTitle: () =>
		mutationOptions({
			mutationKey: [...marqueeAdminKeys.takedowns(), "block"],
			mutationFn: (data: TakedownInput) => blockMarqueeTitle({ data }),
		}),
	unblockTitles: () =>
		mutationOptions({
			mutationKey: [...marqueeAdminKeys.takedowns(), "unblock"],
			mutationFn: (ids: string[]) => unblockMarqueeTitles({ data: { ids } }),
		}),
	setReportStatus: () =>
		mutationOptions({
			mutationKey: [...marqueeAdminKeys.reports(), "status"],
			mutationFn: (data: ReportStatusInput) => setMarqueeReportStatus({ data }),
		}),
	updateSettings: () =>
		mutationOptions({
			mutationKey: [...marqueeAdminKeys.settings(), "update"],
			// One row: the form's `id` names nothing the server needs.
			mutationFn: ({ id: _id, ...data }: SettingsInput & { id: string }) => updateMarqueeSettings({ data }),
		}),
	setPlayback: () =>
		mutationOptions({
			mutationKey: [...marqueeAdminKeys.settings(), "playback"],
			mutationFn: (enabled: boolean) => setMarqueePlayback({ data: { enabled } }),
		}),
	setAds: () =>
		mutationOptions({
			mutationKey: [...marqueeAdminKeys.settings(), "ads"],
			mutationFn: (enabled: boolean) => setMarqueeAds({ data: { enabled } }),
		}),
	setSourceOrder: () =>
		mutationOptions({
			mutationKey: [...marqueeAdminKeys.settings(), "source-order"],
			mutationFn: (mode: "auto" | "manual") => setMarqueeSourceOrder({ data: { mode } }),
		}),
	createBillboard: () =>
		mutationOptions({
			mutationKey: [...marqueeAdminKeys.billboards(), "create"],
			mutationFn: (data: BillboardInput) => createMarqueeBillboard({ data }),
		}),
	updateBillboard: () =>
		mutationOptions({
			mutationKey: [...marqueeAdminKeys.billboards(), "update"],
			mutationFn: (data: BillboardInput & { id: string; updatedAt: string }) => updateMarqueeBillboard({ data }),
		}),
	reorderBillboards: () =>
		mutationOptions({
			mutationKey: [...marqueeAdminKeys.billboards(), "reorder"],
			mutationFn: (data: { page: MarqueePage; ids: string[] }) => reorderMarqueeBillboards({ data }),
		}),
	deleteBillboards: () =>
		mutationOptions({
			mutationKey: [...marqueeAdminKeys.billboards(), "delete"],
			mutationFn: (ids: string[]) => deleteMarqueeBillboards({ data: { ids } }),
		}),
	createCollection: () =>
		mutationOptions({
			mutationKey: [...marqueeAdminKeys.collections(), "create"],
			mutationFn: (data: CollectionInput) => createMarqueeCollection({ data }),
		}),
	updateCollection: () =>
		mutationOptions({
			mutationKey: [...marqueeAdminKeys.collections(), "update"],
			mutationFn: (data: CollectionInput & { id: string; updatedAt: string }) => updateMarqueeCollection({ data }),
		}),
	deleteCollections: () =>
		mutationOptions({
			mutationKey: [...marqueeAdminKeys.collections(), "delete"],
			mutationFn: (ids: string[]) => deleteMarqueeCollections({ data: { ids } }),
		}),
	saveLayout: () =>
		mutationOptions({
			mutationKey: [...marqueeAdminKeys.all, "layout", "save"],
			mutationFn: (data: LayoutInput) => setMarqueeLayout({ data }),
		}),
	purgeCache: () =>
		mutationOptions({
			mutationKey: [...marqueeAdminKeys.settings(), "purge"],
			mutationFn: () => purgeMarqueeCache(),
		}),
};
