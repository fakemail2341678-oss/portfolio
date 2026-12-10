# A test, then the gates

The service's test saves items without an address, so it fails since step 3. This step gives its items addresses, tests the new rule, then runs the standard, the tests and the type check over your work.

## The test's items get addresses

`tests/server/bookmarks-service.test.ts` runs the service against a real Postgres (PGlite) in memory. Its `input` gives every item a default address:

```change tests/server/bookmarks-service.test.ts
 	title: "Momo Kitchen",
 	summary: "",
+	url: "https://momo.example.com/",
 	...overrides,
```

and `create` gives each item its own, after its title, since the constraint refuses two of one address:

```change tests/server/bookmarks-service.test.ts
-/** An item called `title`, with `summary`. */
+/** An item called `title`, with `summary`, at `https://example.com/<title>`. */
 const create = (title: string, summary = "", overrides: Partial<BookmarksInput> = {}) =>
 	bookmarks.create(
 		services(),
-		input({ title: text(title), summary: text(summary), ...overrides }),
+		input({ title: text(title), summary: text(summary), url: `https://example.com/${title}`, ...overrides }),
 	);
```

One test writes a row straight into the table, past the service, so the row needs its address there too:

```change tests/server/bookmarks-service.test.ts
-		await testDb.db.insert(schema.bookmarks).values({ id: CLIENT_ID, title: "Theirs", createdBy: null });
+		await testDb.db
+			.insert(schema.bookmarks)
+			.values({ id: CLIENT_ID, title: "Theirs", url: "https://theirs.example.com/", createdBy: null });
```

## Test what you added

The search finds an address:

```change tests/server/bookmarks-service.test.ts
-	it("creates items and lists them, newest change first, searchable by title and summary", async () => {
+	it("creates items and lists them, newest change first, searchable by title, summary and address", async () => {
 		await create("Alpha", "first");
 		await create("Beta", "second");
 		expect((await list()).items.map(titleOf)).toEqual(["Beta", "Alpha"]);
 		expect((await list("seco")).items.map(titleOf)).toEqual(["Beta"]);
+		expect((await list("example.com/Beta")).items.map(titleOf)).toEqual(["Beta"]);
 		expect((await list()).total).toBe(2);
```

and a second bookmark of one address is refused on its field, while `isUrlFree` answers for any address, and for an item's own:

```change tests/server/bookmarks-service.test.ts
 		const missing = await bookmarks.get(services(), item.id).catch((error: unknown) => error);
 		expect(isAppError(missing) && missing.code).toBe("NOT_FOUND");
 	});
+
+	it("refuses an address already bookmarked, on its field, and says which are free", async () => {
+		const alpha = await create("Alpha");
+		const taken = await create("Again", "", { url: alpha.url }).catch((error: unknown) => error);
+		expect(isAppError(taken) && taken.fieldErrors?.url).toBeTruthy();
+		expect(await bookmarks.isUrlFree(services(), { url: alpha.url })).toBe(false);
+		expect(await bookmarks.isUrlFree(services(), { url: alpha.url, id: alpha.id })).toBe(true);
+		expect(await bookmarks.isUrlFree(services(), { url: "https://example.com/Beta" })).toBe(true);
+	});
 });
```

```quiz own-address
Why does every item `create` makes get an address of its own?
- [ ] The search test looks for each address
- [x] The table refuses a second row with an address it already has
- [ ] `insertOnce` needs a different address for each id

`bookmarks_url_unique` holds in the test's database as in yours: two items at `https://momo.example.com/` and the second save is a CONFLICT. Only the test of the rule makes one on purpose.
```

## The gates for your work

The last check runs these, and each has to pass: the standard over the whole tree, the service's test and the guards' test, the messages in both languages, and the type check.

```check
pnpm standard
pnpm vitest run --project server tests/server/bookmarks-service.test.ts tests/server/functions-guards.test.ts
pnpm i18n:check
pnpm typecheck
```

```sh
pnpm learn:check bookmarks 7
```

Before a change like this one is done in the repository, `pnpm gates` runs every gate (the stories, the browser review, the build and the rest); `pnpm test:storybook` alone runs the stories, the form's among them.

## When you are done

The exercise is yours to keep on its branch, or to drop: `git switch main`, then `git branch -D learn/bookmarks`. The local database still has the table: delete `.data/pglite`, and the next `pnpm dev:local` makes a new one, migrated and seeded.
