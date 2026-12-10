# The address in the schemas

The table has the address; now the schemas the form and the server share take it, and the list's rows carry it. TypeScript then points at every file that makes a row by hand, and you give each the address too.

## The input schema

`src/features/bookmarks/schema.ts` holds one input schema for the form (in the browser) and the server functions (on the server). Bring in the validator for addresses:

```change src/features/bookmarks/schema.ts
-import { optionalText, required } from "@/lib/validation";
+import { optionalText, required, url } from "@/lib/validation";
```

and add the field:

```change src/features/bookmarks/schema.ts
 export const bookmarksInputSchema = z.strictObject({
 	title: required({ max: 120 }),
 	summary: optionalText({ max: 280 }),
+	url: url(),
 });
```

`url()` trims the text, requires it, accepts only `http` and `https` (a `javascript:` address never reaches a link), and its errors are messages in both languages. Being one schema, it checks the form as you type and the server function's input when it arrives.

```quiz where-the-error-comes-from
Where does the form's "Enter a valid web address starting with http:// or https://." come from when you type `ftp://example.com`?
- [ ] The browser's own check of a `type="url"` field
- [x] `url()` in `src/lib/validation.ts`, through the shared input schema
- [ ] The server's answer to the save

The form validates with `bookmarksInputSchema` on every change, so the message is the validator's, in the page's language, before anything is sent. The server parses the same schema again when the save arrives.
```

## The list's rows

The list's rows are what crosses the wire: the repository parses every row with `bookmarksListItemSchema`, and a column the schema doesn't name is left out. Add the address:

```change src/features/bookmarks/schema.ts
 	title: z.string(),
+	url: z.string(),
 	updatedAt: isoDateTime(),
```

`bookmarksDetailSchema` extends the row's schema, so the edit page gets the address too.

## What the types bring along

A row made by hand now lacks a field, and TypeScript says where. The row an optimistic save shows until the server's arrives:

```change src/features/bookmarks/lib/draft-row.ts
 		title: input.title,
+		url: input.url,
 		updatedAt: new Date().toISOString(),
```

and the stories' sample rows, which stand in for the server functions' answers:

```change .storybook/mocks/functions/bookmarks.ts
 	title: "Sample item",
+	url: "https://example.com/sample",
 	summary: "A summary of the sample item.",
```

```change .storybook/mocks/functions/bookmarks.ts
 		title: "Another item",
+		url: "https://example.com/another",
 		updatedAt: "2026-01-11T08:00:00.000Z",
```

The service's test now saves items without an address and fails; step 7 gives them one. Check the step:

```sh
pnpm learn:check bookmarks 3
```
