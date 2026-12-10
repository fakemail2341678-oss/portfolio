# Rich text

Rich text is the one place a user's input becomes HTML on someone else's page, so it is the one place a mistake becomes cross-site scripting. The repository closes it three ways: the editor can only make a small set of tags; the server sanitizes the HTML to exactly that set, before storing it and before sending it; and the page can only render HTML whose type says it was sanitized. This lesson follows the HTML from the editor to the page.

## The field and its editor

<!-- code: src/components/forms/fields/rich-text-field.tsx -->

<!-- code: src/components/forms/fields/rich-text-editor.tsx#extensions -->

<!-- code: src/components/forms/fields/rich-text-editor.tsx#editor -->

The toolbar (`Toolbar`, above the region) is one `role="toolbar"` with roving focus: Tab reaches it once, and the arrow keys, Home and End move along its buttons. `rich-text-mentions.tsx` adds `@` mentions for a form that passes `mentions`.

## The server's allowlist

<!-- code: src/server/rich-text/sanitize.ts#allowlist -->

Test CRUD's repository calls `sanitizeRichText` on the body before every write (the lesson "The repository"), and its schema limits the body's length before that.

```quiz sanitize-link
The browser sends `<a href="javascript:alert(1)">click</a>`. What is stored?
- [ ] The link, with `rel` and `target` added
- [ ] Nothing: the save is refused
- [x] `click`, as plain text

The scheme isn't allowed, so the `href` goes; a link with no `href` is excluded and its text kept.
```

## Only sanitized HTML on the page

<!-- code: src/lib/safe-html.ts -->

<!-- code: src/components/rich-text-content.tsx -->

```quiz safe-html-line
Click the line that makes a plain string unusable as `RichTextContent`'s `html`.
<!-- code: src/lib/safe-html.ts -->
answer: `export type SafeHtml =`

The brand is a property no string has: TypeScript refuses a `string` where a `SafeHtml` is expected, and only `sanitizeRichText` casts one.
```
