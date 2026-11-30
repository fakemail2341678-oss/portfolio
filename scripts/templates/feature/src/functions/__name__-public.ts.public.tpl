import { createServerFn } from "@tanstack/react-start";
import type { Public__Pascal__Card, Public__Pascal__Page } from "@/features/__name__/schema";
import { __camel__PublicList, __camel__SlugParamSchema } from "@/features/__name__/search";
import { zodInput } from "@/functions/_lib/validator";
import { withPublic } from "@/middleware/services";
import * as __camel__ from "@/server/__name__/service";

/**
 * __Title__'s public reads: no sign-in. The service only ever returns
 * published rows, and a draft looks exactly like a missing slug (NOT_FOUND).
 */
export const listPublic__Pascal__ = createServerFn({ method: "GET" })
	.middleware([withPublic])
	.validator(zodInput(__camel__PublicList.input))
	.handler(({ data, context }): Promise<Public__Pascal__Page> => __camel__.listPublished(context, data));

export const getPublic__Pascal__ = createServerFn({ method: "GET" })
	.middleware([withPublic])
	.validator(zodInput(__camel__SlugParamSchema))
	.handler(({ data, context }): Promise<Public__Pascal__Card> => __camel__.getPublished(context, data.slug));
