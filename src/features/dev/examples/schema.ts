import { z } from "zod";
import { clientIdSchema } from "@/lib/crud/schema";
import { bulkIdsSchema, type CursorPage, type Paged } from "@/lib/list/paging";
import { email, required } from "@/lib/validation";

/**
 * The dev examples' data: a small in-memory task list on the dev server
 * (src/server/examples/tasks.ts), shared by the filters, DataTable and
 * optimistic-update examples. Nothing here touches the database.
 */

export const EXAMPLE_PRIORITIES = ["low", "medium", "high"] as const;
export type ExamplePriority = (typeof EXAMPLE_PRIORITIES)[number];

export type ExampleTask = {
	id: string;
	title: string;
	priority: ExamplePriority;
	done: boolean;
	createdAt: string;
};

export type ExampleTaskPage = Paged<ExampleTask>;

/** The feed example's kinds of event (src/server/examples/feed.ts). */
export const EXAMPLE_EVENT_KINDS = ["deploy", "comment", "alert"] as const;
export type ExampleEventKind = (typeof EXAMPLE_EVENT_KINDS)[number];

/** One event of the feed example: a thousand of them, newest first, read by cursor. */
export type ExampleEvent = { id: string; kind: ExampleEventKind; title: string; at: string };
export type ExampleEventPage = CursorPage<ExampleEvent>;

export const exampleTaskIdSchema = z.object({ id: z.uuid() });

/** The optimistic example's create: the id is the client's (decision 0304), so sending it twice adds one task. */
export const exampleTaskCreateSchema = z.strictObject({
	id: clientIdSchema(),
	title: z.string().trim().min(1).max(80),
});

export const exampleTasksDoneSchema = bulkIdsSchema().extend({
	done: z.boolean(),
	/** Makes the server refuse the change: shows the optimistic rollback. */
	fail: z.boolean().default(false),
});

/** The forms example's server-validated sign-up. */
export const exampleSignupSchema = z.object({ username: required({ max: 32 }), email: email() });

/** The contact form recipe. `website` is the honeypot; `captcha` the Turnstile token when configured. */
export const exampleContactSchema = z.object({
	name: required({ max: 80 }),
	email: email(),
	message: required({ max: 2000 }),
	website: z.string().max(200).optional(),
	captcha: z.string().max(2048).optional(),
});
export type ExampleContactInput = z.output<typeof exampleContactSchema>;

/** The background-jobs recipe: how often its flaky step fails before succeeding (4 is past the 3 retries). */
export const exampleJobSchema = z.object({ failures: z.number().int().min(0).max(4) });

/** Error cases the errors example can trigger on the server: one per status page but "offline" (decision 0308). */
export const EXAMPLE_ERROR_CASES = [
	"unauthorized",
	"session-ended",
	"forbidden",
	"not-found",
	"conflict",
	"rate-limited",
	"crash",
	"maintenance",
	"feature-off",
] as const;
export const exampleErrorSchema = z.object({ case: z.enum(EXAMPLE_ERROR_CASES) });

/** Idempotency example: a message to send, with the key the form made when it opened (none: every call sends). */
export const exampleMessageSchema = z.object({
	text: required({ max: 80 }),
	key: z.uuid().optional(),
});
