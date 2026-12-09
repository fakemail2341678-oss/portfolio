# Test CRUD, line by line

Notes on Test CRUD's code for the Learn course (decision 0447). Each `##` names a region as a lesson's `<!-- code: … -->` line does; each `###` is the line a note starts at, found by its text or a /pattern/, never by its number.

## src/features/test-crud/schema.ts#input
<!-- lines: all -->

### `export const testCrudInputSchema`

One schema for both sides: the form validates with it in the browser, and the server functions validate the same input with it again, because the server never trusts the client. `z.strictObject` refuses a key it doesn't list, so a request can't slip in a field the form doesn't have (CLAUDE.md, MUST 4).

### `title: required` to `summary:`

Each field is built by a helper of `src/lib/validation.ts`, so every form in the repository says "required" and "too long" the same way, in both languages. `required` trims and refuses an empty string; `slug()` wants lowercase words joined by hyphens; `optionalText` allows an empty string.

### `/** Rich-text HTML` to `body:`

Rich text arrives as HTML from the editor. Its limit counts the visible text, not the tags, and the repository sanitizes the HTML when it stores it and again when it reads it (`sanitizeRichText`), so nothing the browser sends can run on another page.

### `status: z.enum`

The status can only be one of `TEST_CRUD_STATUSES` (`constants.ts`). The list's filter, the table's badge and the database's column read the same constant, so a new status is one line.

### `price: currency` to `phone:`

`currency` takes an amount that isn't negative, with at most two decimals; the table keeps it as `numeric(12, 2)`. `phone` wants an international number (`+977…`) that is valid for its country, and `optional: true` lets the field stay empty.

### `tags: tags(`

Tags are trimmed and kept unique, at most 10, each at most 32 characters.

### `images: z.array`

Images are uploaded before the form is saved, straight to Cloudinary, so the form sends only references: each image's id and its alt text, in display order, the first being the cover. At most `TEST_CRUD_MAX_IMAGES` (8).

### `});` to `export type TestCrudInput`

The input's type comes from the schema (`z.output`), never written by hand, so the type and the checks can't disagree.
