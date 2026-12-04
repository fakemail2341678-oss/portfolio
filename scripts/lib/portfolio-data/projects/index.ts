import type { ProjectRecord } from "../types.ts";
import { chaal } from "./chaal.ts";
import { forms } from "./forms.ts";
import { habits } from "./habits.ts";
import { kharcha } from "./kharcha.ts";
import { links } from "./links.ts";
import { marquee } from "./marquee.ts";
import { notes } from "./notes.ts";
import { taskline } from "./taskline.ts";

/**
 * One file per case study: the owner's four products, then the four small apps at /apps. Seeded
 * newest year first; this order breaks ties.
 */
export const projects: ProjectRecord[] = [taskline, kharcha, chaal, marquee, notes, links, habits, forms];
