import { createServerFn } from "@tanstack/react-start";
import type { ChaalLabState, ChaalLaneCheck } from "@/features/chaal/schema";
import { requirePermission } from "@/middleware/auth";
import { withServices } from "@/middleware/services";
import { chaalAdmin } from "@/server/chaal/admin/context";
import * as lab from "@/server/chaal/admin/lab";

/** /admin/chaal/lab (Task 71, `chaal:configure`): the setup and this server's Lichess calls, and a check of the public lane. */

export const getChaalLab = createServerFn({ method: "GET" })
	.middleware([requirePermission("chaal:configure"), withServices])
	.handler(({ context }): Promise<ChaalLabState> => lab.labState(chaalAdmin(context)));

export const pingChaalPublicLane = createServerFn({ method: "POST" })
	.middleware([requirePermission("chaal:configure"), withServices])
	.handler(({ context }): Promise<ChaalLaneCheck> => lab.checkPublicLane(chaalAdmin(context)));
