import type { ProjectRecord } from "../types.ts";
import { chaal } from "./chaal.ts";
import { kharcha } from "./kharcha.ts";
import { marquee } from "./marquee.ts";
import { taskline } from "./taskline.ts";

/** One file per case study: the owner's four products. Seeded newest year first; this order breaks ties. */
export const projects: ProjectRecord[] = [taskline, kharcha, chaal, marquee];
