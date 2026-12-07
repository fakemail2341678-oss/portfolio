import type { z } from "zod";
import { listSchema } from "@/lib/crud/schema";

/**
 * The URL contract of /app/__product__/__name__ (the list contract, docs/guides/crud.md). The
 * route imports from here, never from ./schema.ts (decision 0151).
 */

/** Rows on a page. */
export const __UPPER___PAGE_SIZE = 25;

/** Search and page, newest change first, and the list function's input. Add filters here. */
export const __camel__List = listSchema({ sorts: ["-updated"], filters: {}, pageSizes: [__UPPER___PAGE_SIZE] });
export type __Pascal__Search = z.output<typeof __camel__List.search>;
export type __Pascal__ListInput = z.output<typeof __camel__List.input>;
