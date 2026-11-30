import { crudCollection } from "@/lib/crud/collection";
import { chaalKeys } from "../keys";
import type { ChaalAnalysisSummary } from "./schema";

/**
 * "My analyses" as a TanStack DB collection over its query (decision 0336): a save and a
 * delete show at once, go back if the server refuses, and are tried again after a lost
 * answer. Imported by components below Chaal's `<DbScope>` only (0189).
 */
export const chaalAnalysisRows = crudCollection<ChaalAnalysisSummary>("chaal-analyses", chaalKeys.analyses());
