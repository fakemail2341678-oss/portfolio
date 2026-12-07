import { createServerFn } from "@tanstack/react-start";
import type { PublicTestCrudDetail, PublicTestCrudPage } from "@/features/test-crud/schema";
import { testCrudPublicList, testCrudSlugParamSchema } from "@/features/test-crud/search";
import { zodInput } from "@/functions/_lib/validator";
import { requireDev } from "@/middleware/dev";
import { withPublic } from "@/middleware/services";
import * as testCrud from "@/server/test-crud/service";

/**
 * Test CRUD's public reads: no sign-in. The service only ever returns
 * published rows, and a draft looks exactly like a missing slug (NOT_FOUND).
 * For the /dev/test-crud reference pages, dev-only like the pages.
 */
export const listPublicTestCrud = createServerFn({ method: "GET" })
	.middleware([requireDev, withPublic])
	.validator(zodInput(testCrudPublicList.input))
	.handler(({ data, context }): Promise<PublicTestCrudPage> => testCrud.listPublished(context, data));

export const getPublicTestCrud = createServerFn({ method: "GET" })
	.middleware([requireDev, withPublic])
	.validator(zodInput(testCrudSlugParamSchema))
	.handler(({ data, context }): Promise<PublicTestCrudDetail> => testCrud.getPublished(context, data.slug));
