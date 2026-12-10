# The list and the form

The address shows in the list as a link, and the form asks for it, checking while you type whether another bookmark has it. Both need their words in English and Nepali.

## The column

The admin list's columns are data, in `src/features/bookmarks/columns.tsx`. Add one after the title: hideable from the Columns menu, cut short with an ellipsis, and its text in the CSV export.

```change src/features/bookmarks/columns.tsx
 		csv: (row) => row.title,
 	},
+	{
+		id: "url",
+		header: m.bookmarks_col_url,
+		hideable: true,
+		cellClassName: "max-w-72 truncate",
+		cell: (row) => (
+			<a href={row.url} rel="noreferrer" className="underline-offset-2 hover:underline">
+				{row.url}
+			</a>
+		),
+		csv: (row) => row.url,
+	},
```

`header` is the message itself, not its text: the table calls it when it renders, in the reader's language.

## The field

The form needs the kit's check while typing and the new server function:

```change src/features/bookmarks/components/bookmarks-form.tsx
 import { formValidators, useAppForm } from "@/components/forms";
+import { availabilityValidators } from "@/components/forms/async-validators";
 import { FormSection, StickyFormBar } from "@/components/page/form-layout";
 import { Button } from "@/components/ui/button";
+import { isBookmarksUrlFree } from "@/functions/bookmarks";
 import { useOwnAccess } from "@/hooks/use-can";
```

The field starts as the item's address, or empty for a new one:

```change src/features/bookmarks/components/bookmarks-form.tsx
 			summary: item?.summary ?? "",
+			url: item?.url ?? "",
 		} as BookmarksFormValues,
```

and goes after the summary. `availabilityValidators` waits until you pause typing, asks only about an address the schema accepts, and puts the message on the field when the answer is "taken". Saving checks again on the server, whatever the field said.

```change src/features/bookmarks/components/bookmarks-form.tsx
 						<field.TextareaField label={m.bookmarks_field_summary()} optional rows={3} maxLength={280} showCount />
 					)}
 				</form.AppField>
+				<form.AppField
+					name="url"
+					validators={availabilityValidators({
+						isAvailable: (url) => isBookmarksUrlFree({ data: { url, ...(item ? { id: item.id } : {}) } }),
+						accepts: (url) => bookmarksInputSchema.shape.url.safeParse(url).success,
+						message: m.bookmarks_url_taken,
+					})}
+				>
+					{(field) => <field.UrlField label={m.bookmarks_field_url()} />}
+				</form.AppField>
 			</FormSection>
```

```quiz accepts
Why does the field ask the server only about an address its schema accepts?
- [ ] The server function would refuse anything else
- [x] A half-typed address would ask on every pause for an answer that can't matter
- [ ] The schema runs on the server too

`https://exa` can't be saved, so whether it is free doesn't matter yet. Checking it first keeps the server out of it until the address could be saved.
```

## Its words

The column's header and the field's label, in both files:

```messages
bookmarks_col_url: Address | ठेगाना
bookmarks_field_url: Address | ठेगाना
```

## The story

The story that fills the form and saves now has to type an address, or the save never leaves the form:

```change src/features/bookmarks/components/bookmarks.stories.tsx
 		await userEvent.type(canvas.getByLabelText(new RegExp(`^${m.bookmarks_field_summary()}`)), "Dumplings.");
+		await userEvent.type(canvas.getByRole("textbox", { name: m.bookmarks_field_url() }), "https://momo.example.com/");
 		await userEvent.click(canvas.getByRole("button", { name: m.crud_create() }));
```

```change src/features/bookmarks/components/bookmarks.stories.tsx
 						summary: "Dumplings.",
+						url: "https://momo.example.com/",
 					}),
```

Open `/admin/bookmarks/new`, save a bookmark, then try its address again in a second one: the field says it is taken before you save. Check the step:

```sh
pnpm learn:check bookmarks 6
```
