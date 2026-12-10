# The service, and a server function

The service audits the address with the rest of an edit and answers the form's question, is this address free. A new server function opens that question to the browser behind the read permission, with its row in the guards' test and its stand-in for the stories.

## The service

`src/server/bookmarks/service.ts` records each edit in the audit log with what changed. Add the address to what it compares and shows:

```change src/server/bookmarks/service.ts
-const SUMMARIZED = ["title", "summary"] as const;
+const SUMMARIZED = ["title", "summary", "url"] as const;
 const COMPARED = SUMMARIZED;
 const summary = (item: BookmarksDetail) => ({
 	title: item.title,
 	summary: item.summary,
+	url: item.url,
 });
```

Then the question. It only reads, so it takes only the database from the call's services:

```change src/server/bookmarks/service.ts
 export const get = ({ db, actor }: Services, id: string): Promise<BookmarksDetail> =>
 	repo.getBookmarks(db, id, accessOf(actor));
+
+/** Whether an address is free: the form asks while the user types; saving checks again. */
+export const isUrlFree = ({ db }: Pick<Services, "db">, input: { url: string; id?: string | undefined }) =>
+	repo.isUrlFree(db, input.url, input.id);
```

## Its input

A server function validates its input with a strict schema before the service sees it. The form sends the address, and the item's id when it edits one, so its own address isn't "taken":

```change src/features/bookmarks/schema.ts
 export type BookmarksFormValues = z.input<typeof bookmarksInputSchema>;
+
+/** The form's question while typing: is this address free, but for the item being edited? */
+export const bookmarksUrlCheckSchema = z.strictObject({ url: z.string().max(2048), id: z.uuid().optional() });
```

## The server function

`src/functions/bookmarks.ts` is the browser's only door into the bookmarks on the server. Bring in the schema:

```change src/functions/bookmarks.ts
 	bookmarksCreateSchema,
 	bookmarksUpdateSchema,
+	bookmarksUrlCheckSchema,
 } from "@/features/bookmarks/schema";
```

and add the function beside the other reads, in the one order every server function follows: the permission first, then the services, then the input, then one call into the service.

```change src/functions/bookmarks.ts
 	.validator(zodInput(idSchema))
 	.handler(({ data, context }): Promise<BookmarksDetail> => bookmarks.get(context, data.id));
+
+/** Whether an address is free (the form checks while typing; saving checks again). */
+export const isBookmarksUrlFree = createServerFn({ method: "GET" })
+	.middleware([requirePermission("bookmarks:read"), withServices])
+	.validator(zodInput(bookmarksUrlCheckSchema))
+	.handler(({ data, context }): Promise<boolean> => bookmarks.isUrlFree(context, data));
```

```quiz who-may-ask
A signed-in user without `bookmarks:read` calls `isBookmarksUrlFree`. What happens?
- [ ] The validator refuses the input first
- [x] `requirePermission` answers FORBIDDEN, before the services, the validator or the service run
- [ ] The service returns `false`

Middleware runs before the validator, and `requirePermission` comes first in it, so a caller who may not read bookmarks learns nothing, not even whether their input was well formed. Signed out, the same check answers UNAUTHORIZED.
```

## Its row in the guards' test

`tests/server/functions-guards.test.ts` lists every server function with the permission it needs, and fails on a function it doesn't list, or listed with another guard. The generator wrote the feature's rows; add the new one:

```change tests/server/functions-guards.test.ts
 	["getBookmarks", "bookmarks:read"],
+	["isBookmarksUrlFree", "bookmarks:read"],
 	["createBookmarks", "bookmarks:create"],
```

## Its stand-in for the stories

Storybook runs without a server: it swaps every `@/functions/…` module for its stand-in in `.storybook/mocks/functions/`, so each export needs one there. This one says every address is free:

```change .storybook/mocks/functions/bookmarks.ts
 export const getBookmarks = fn(async (): Promise<BookmarksDetail> => sampleBookmarks).mockName("getBookmarks");
+export const isBookmarksUrlFree = fn(async (): Promise<boolean> => true).mockName("isBookmarksUrlFree");
```

Check the step:

```sh
pnpm learn:check bookmarks 5
```
