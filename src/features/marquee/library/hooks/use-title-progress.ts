import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useCrudCollection, useLiveRows } from "@/components/crud/use-crud-collection";
import { useSession } from "@/hooks/use-session";
import { getLocale } from "@/paraglide/runtime";
import { marqueeProgressRows } from "../collection";
import { EMPTY, localProgress, type TitleRef } from "../components/title-progress-button";
import type { SeriesShape } from "../lib/progress";
import { progressRowsOf } from "../lib/rows";
import { marqueeTitleProgressQueryOptions } from "../queries";
import type { TitleProgressData } from "../types";

export function useTitleProgress(ref: TitleRef, shape?: SeriesShape): TitleProgressData {
	const session = useSession();
	const locale = getLocale();
	const { data } = useQuery({
		...marqueeTitleProgressQueryOptions(locale, ref.media, ref.id),
		enabled: Boolean(session),
	});
	// A mark shows before the server answers (decision 0333): the page reads its one row.
	const [row] =
		useLiveRows(useCrudCollection(marqueeProgressRows(locale, ref.media, String(ref.id))), progressRowsOf(data)) ?? [];
	const [local, setLocal] = useState<TitleProgressData>(EMPTY);
	// biome-ignore lint/correctness/useExhaustiveDependencies: ref and shape come with the page.
	useEffect(() => {
		if (!session) setLocal(localProgress(ref, shape));
		// The browser's progress is read once per page.
	}, [session]);
	return session ? (row?.progress ?? EMPTY) : local;
}
