import type { PostRecord } from "../types.ts";
import { aTableThatStoppedShifting } from "./a-table-that-stopped-shifting.ts";
import { firstLoadAsksNothing } from "./first-load-asks-nothing.ts";
import { moneyInMinorUnits } from "./money-in-minor-units.ts";

/** One file per article; the journal sorts them by date. Each is about work in this repository (decision 0340). */
export const posts: PostRecord[] = [aTableThatStoppedShifting, firstLoadAsksNothing, moneyInMinorUnits];
