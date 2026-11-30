import { createServerFn } from "@tanstack/react-start";
import { type LabPlayer, type LabSource, labPlayerInputSchema } from "@/features/marquee/admin/schema";
import { zodInput } from "@/functions/_lib/validator";
import { requirePermission } from "@/middleware/auth";
import { withServices } from "@/middleware/services";
import * as lab from "@/server/marquee/admin/player-lab";

/** /admin/marquee/player-lab: every source, enabled or not, filled for one title (`marquee:configure`). */

// list: bounded, every source the admins configured, the lab's picker shows them all.
export const listMarqueeLabSources = createServerFn({ method: "GET" })
	.middleware([requirePermission("marquee:configure"), withServices])
	.handler(({ context }): Promise<LabSource[]> => lab.listLabSources(context));

export const previewMarqueeLabPlayer = createServerFn({ method: "GET" })
	.middleware([requirePermission("marquee:configure"), withServices])
	.validator(zodInput(labPlayerInputSchema))
	.handler(({ data, context }): Promise<LabPlayer> => lab.openLabPlayer(context, data));
