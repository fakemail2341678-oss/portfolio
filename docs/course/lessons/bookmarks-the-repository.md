# Search, and an address taken

The repository is where the SQL is. In this step the list's search takes in the address, a query answers whether an address is free, and the database's refusal of a second bookmark of one address becomes an error on the form's field.

## Search the address too

The list's search looks for each word in the columns of `SEARCHED` (`textSearch`, `src/server/db/list.ts`). Add the address:

```change src/server/bookmarks/repository.ts
-const SEARCHED = [bookmarks.title, bookmarks.summary];
+const SEARCHED = [bookmarks.title, bookmarks.summary, bookmarks.url];
```

## Is an address free?

Two helpers of the CRUD kit do the work: `isValueFree` asks whether a column's value is used by any row but one, and `uniqueViolation` reads Postgres's "duplicate key" error. Bring them in, with the messages:

```change src/server/bookmarks/repository.ts
 import type { RecordAccessOf } from "@/lib/crud/access";
-import { createdByOf, findOrThrow, insertOnce, listPage, updateVersioned } from "@/server/db/crud";
+import { m } from "@/paraglide/messages";
+import {
+	createdByOf,
+	findOrThrow,
+	insertOnce,
+	isValueFree,
+	listPage,
+	uniqueViolation,
+	updateVersioned,
+} from "@/server/db/crud";
```

Then the query the form will ask while you type, and what a save makes of the refusal:

```change src/server/bookmarks/repository.ts
 export const bookmarksCreators = (db: Db, ids: ReadonlyArray<string>) => createdByOf(db, bookmarks, ids);
+
+/** Whether no item but `exceptId` (the one being edited) has `url`: the form's check while typing. */
+export const isUrlFree = (db: Db, url: string, exceptId?: string) =>
+	isValueFree(db, bookmarks, bookmarks.url, url, exceptId);
+
+/** A taken address becomes an error on its field; any other failure goes on as it was. */
+const saveError = (error: unknown) =>
+	uniqueViolation(error, { bookmarks_url_unique: { field: "url", message: m.bookmarks_url_taken } });
```

`uniqueViolation` looks for the constraint by name, `bookmarks_url_unique` from the last step. For it, the save fails as a `CONFLICT` whose field errors put the message on `url`, and the form shows it under the field; any other error comes back unchanged. The message is new, in both files:

```messages
bookmarks_url_taken: This address is already bookmarked. | यो ठेगाना पहिले नै बुकमार्क गरिएको छ।
```

## Saving catches it

A create and an edit can each meet the constraint. Wrap each in `try`, and send what fails through `saveError`:

```change src/server/bookmarks/repository.ts
 ): Promise<{ item: BookmarksDetail; repeat: boolean }> {
-	const { row, repeat } = await insertOnce(
-		tx,
-		bookmarks,
-		{
-			...input,
-			createdBy: options.userId,
-		},
-		{ isOwn: (existing) => existing.createdBy === options.userId, what: WHAT },
-	);
-	return { item: bookmarksDetailSchema.parse({ ...row, ...options.access(row) }), repeat };
+	try {
+		const { row, repeat } = await insertOnce(
+			tx,
+			bookmarks,
+			{
+				...input,
+				createdBy: options.userId,
+			},
+			{ isOwn: (existing) => existing.createdBy === options.userId, what: WHAT },
+		);
+		return { item: bookmarksDetailSchema.parse({ ...row, ...options.access(row) }), repeat };
+	} catch (error) {
+		throw saveError(error);
+	}
 }
```

```change src/server/bookmarks/repository.ts
 ): Promise<{ item: BookmarksDetail; before: BookmarksDetail }> {
-	const found = await findOrThrow(tx, bookmarks, id, WHAT);
-	const before = bookmarksDetailSchema.parse({ ...found, ...options.access(found) });
-	const row = await updateVersioned(tx, bookmarks, {
-		id,
-		version: options.version,
-		set: input,
-		what: WHAT,
-		// Sent again after it landed: the item already holds the edit (decision 0304).
-		repeat: () => true,
-	});
-	return { item: bookmarksDetailSchema.parse({ ...row, ...options.access(row) }), before };
+	try {
+		const found = await findOrThrow(tx, bookmarks, id, WHAT);
+		const before = bookmarksDetailSchema.parse({ ...found, ...options.access(found) });
+		const row = await updateVersioned(tx, bookmarks, {
+			id,
+			version: options.version,
+			set: input,
+			what: WHAT,
+			// Sent again after it landed: the item already holds the edit (decision 0304).
+			repeat: () => true,
+		});
+		return { item: bookmarksDetailSchema.parse({ ...row, ...options.access(row) }), before };
+	} catch (error) {
+		throw saveError(error);
+	}
 }
```

```quiz race
Why does a save count on the constraint instead of asking `isUrlFree` before it writes?
- [ ] `isUrlFree` is too slow to call on every save
- [x] Two saves of one address at the same moment would both hear "free"; the constraint refuses the second
- [ ] A server function can't call the repository twice

A check before the write and the write are two steps, and another save can land between them. The unique constraint is one step inside Postgres, so it is the answer that can't be raced. `isUrlFree` is only the form's early hint.
```

Check the step:

```sh
pnpm learn:check bookmarks 4
```
