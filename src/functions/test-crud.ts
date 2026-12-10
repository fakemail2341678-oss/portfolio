import { createServerFn } from "@tanstack/react-start";
import {
	type TestCrudDetail,
	type TestCrudListItem,
	type TestCrudPage,
	testCrudCreateSchema,
	testCrudSlugCheckSchema,
	testCrudStatusUpdateSchema,
	testCrudUpdateSchema,
} from "@/features/test-crud/schema";
import { testCrudList } from "@/features/test-crud/search";
import { zodInput } from "@/functions/_lib/validator";
import { idSchema } from "@/lib/crud/schema";
import { bulkIdsSchema } from "@/lib/list/paging";
import { requireAnyPermission, requirePermission } from "@/middleware/auth";
import { withServices } from "@/middleware/services";
import * as testCrud from "@/server/test-crud/service";

/**
 * Test CRUD admin server functions: the permission check first (anonymous calls
 * get UNAUTHORIZED, users without it FORBIDDEN, whatever the UI shows), the
 * input validated with the shared schema, then one call into the service.
 * Editing and deleting let in the `-own` permission too: the service then
 * refuses an item the user didn't create (decision 0444).
 * Images are attachment ids (uploaded beforehand, straight to Cloudinary).
 */

// learn:start functions
export const listTestCrud = createServerFn({ method: "GET" })
	.middleware([requirePermission("test-crud:read"), withServices])
	.validator(zodInput(testCrudList.input))
	.handler(({ data, context }): Promise<TestCrudPage> => testCrud.list(context, data));
// learn:end functions

/** Tags in use, for the list's tag filter. */
// list: bounded, a filter's options, at most 200 tags (the repository's limit).
export const listTestCrudTags = createServerFn({ method: "GET" })
	.middleware([requirePermission("test-crud:read"), withServices])
	.handler(({ context }): Promise<string[]> => testCrud.listTags(context));

export const getTestCrud = createServerFn({ method: "GET" })
	.middleware([requirePermission("test-crud:read"), withServices])
	.validator(zodInput(idSchema))
	.handler(({ data, context }): Promise<TestCrudDetail> => testCrud.get(context, data.id));

/** Whether a slug is free (the form's SlugField checks while typing; saving checks again). */
export const isTestCrudSlugFree = createServerFn({ method: "GET" })
	.middleware([requirePermission("test-crud:read"), withServices])
	.validator(zodInput(testCrudSlugCheckSchema))
	.handler(({ data, context }): Promise<boolean> => testCrud.isSlugFree(context, data));

/** With the client's id (optional), sending it again returns the same item (decision 0304). */
// learn:start create
export const createTestCrud = createServerFn({ method: "POST" })
	.middleware([requirePermission("test-crud:create"), withServices])
	.validator(zodInput(testCrudCreateSchema))
	.handler(({ data, context }): Promise<TestCrudDetail> => testCrud.create(context, data));
// learn:end create

export const updateTestCrud = createServerFn({ method: "POST" })
	.middleware([requireAnyPermission("test-crud:update", "test-crud:update-own"), withServices])
	.validator(zodInput(testCrudUpdateSchema))
	.handler(({ data, context }): Promise<TestCrudDetail> => testCrud.update(context, data));

export const setTestCrudStatus = createServerFn({ method: "POST" })
	.middleware([requirePermission("test-crud:publish"), withServices])
	.validator(zodInput(testCrudStatusUpdateSchema))
	.handler(({ data, context }): Promise<TestCrudListItem> => testCrud.setStatus(context, data));

/** Deletes one or many (bulk delete). Missing ids are ignored; returns how many were deleted. */
export const deleteTestCrud = createServerFn({ method: "POST" })
	.middleware([requireAnyPermission("test-crud:delete", "test-crud:delete-own"), withServices])
	.validator(zodInput(bulkIdsSchema()))
	.handler(({ data, context }): Promise<{ deleted: number }> => testCrud.remove(context, data.ids));
