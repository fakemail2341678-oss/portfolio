import { createServerFn } from "@tanstack/react-start";
import { type KharchaSender, suspendKharchaSenderInputSchema } from "@/features/kharcha/admin/schema";
import { zodInput } from "@/functions/_lib/validator";
import { requirePermission } from "@/middleware/auth";
import { withServices } from "@/middleware/services";
import { listSenders, suspendSender } from "@/server/kharcha/admin/senders";

/** /admin/kharcha/senders (Task 96): invites per sender as counts (`kharcha:read`); suspending one (`kharcha:configure`), audited. */

// list: bounded, the month's busiest senders (TOP_SENDERS, 20) and the suspended ones, one page for the admin.
export const listKharchaSenders = createServerFn({ method: "GET" })
	.middleware([requirePermission("kharcha:read"), withServices])
	.handler(({ context }): Promise<KharchaSender[]> => listSenders(context.db));

export const setKharchaSenderSuspended = createServerFn({ method: "POST" })
	.middleware([requirePermission("kharcha:configure"), withServices])
	.validator(zodInput(suspendKharchaSenderInputSchema))
	.handler(({ data, context }): Promise<void> => suspendSender(context, data));
