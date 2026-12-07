import type { ExplorerQuery } from "./queries";

/** The explorer is read for the opening's name this deep even when its tab is closed. */
export const OPENING_MAX_PLY = 30;

/** The explorer's choice when the page opens: the masters' games, from White's side. */
export const FIRST_EXPLORER: Readonly<Omit<ExplorerQuery, "fen">> = { database: "masters", color: "white" };
