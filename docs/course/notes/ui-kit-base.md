# The UI kit: failures, primitives and rich text

Notes for the module "The UI kit", part 2: the pages a failure gets (`src/components/errors/`), the primitives under the kit (`src/components/ui/`), and rich text from the editor to the page. Each `##` names a region as a lesson's `<!-- code: … -->` line does; each `###` is the line a note starts at, found by its text.

## src/components/errors/status-page.tsx
<!-- lines: all -->

### `import { Link, useMatch, useRouter }`

The router's hooks, the skip link's target, the button, the return address for "Sign in" (`useReturnTo`, without the #hash), the messages.

### `import { useInsideMain }`

Two contexts: whether the page is drawn inside a `<main>` already, and the section's own home.

### `Every failure's page (decision 0308)`

One component for every failure, so a 403 and a 500 look alike and differ only where they should: the words and the way forward.

### `export const STATUS_VARIANTS = [`

The failures there are: not signed in, a session that ended, not allowed, nothing there, a conflict, too many requests, a crash, offline, maintenance, a feature turned off. `as const` makes the list a tuple of literals.

### `One kind of failure, with its own title`

The type is the list's members, so the list and the type can't drift.

### `What to do next: sign in`

Five ways forward. Each failure gets the one that can help.

### `const VARIANTS: Record<StatusVariant`

Every variant's title, text and way forward. A `Record` over the type: a new variant without an entry fails the type check. The texts are message functions, called at render time.

### `unauthorized: { title:`

Not signed in: sign in, and come back here.

### `"session-ended": {`

Signed in, but the session ended (expired, or revoked elsewhere): sign in again, with a reason the sign-in page shows.

### `forbidden: { title:`

Signed in, not allowed: signing in again won't help, so go back.

### `"not-found": { title:`

Nothing there: go home.

### `conflict: { title:`

A conflict, too many requests, a crash, offline, maintenance: each may pass, so try again.

### `"feature-off": { title:`

A feature turned off: go back.

### `A failure's page, in the frame it appears in`

Where it draws: as the page, with `<main>` and `<h1>`; or as a section under a layout that already drew the `<main>`, with `<h2>`. And which reference it shows for support.

### `replaces the variant's text`

The props: a message of the error's own, the error's code, a retry.

### `is the AppError code, kept on the message`

The code, as an attribute the tests read.

### `is how "Try again" re-runs the page`

The error boundary's reset; without one, a reload.

### `export function StatusPage({`

Only the variant is required.

### `variant: StatusVariant;`

The props' types. `| undefined` spells out what an optional prop already allows: `ErrorPage` passes values it may not have (`error.requestId`) straight through.

### `const section = useSectionHome();`

The section's home link and heading face, if the section has its own.

### `const router = useRouter();`

For going back.

### `const returnTo = useReturnTo();`

This page's address, for "Sign in" to come back to.

### `const pageRequestId = useMatch(`

The page request's id, which the root's `beforeLoad` put in the context on the server. `shouldThrow: false`: no match, no id.

### `const reference = requestId ?? pageRequestId;`

The error's own request id first (a server function's), else the page's.

### `const nested = useInsideMain();`

Whether a `<main>` is already around this.

### `const Frame = nested ? "section" : "main";`

The element to draw: a page has one `<main>`, so nested, a `<section>`.

### `const { title, text, next } = VARIANTS[variant];`

The variant's words and way forward.

### `const isNotFound =`

A 404 isn't an alert: nothing went wrong, there's just nothing there.

### `const retry = onRetry ??`

Try again: the boundary's reset, or a reload.

### `// Same markup on the server`

Go back, or home when there is no page to go back to. `canGoBack` is asked on click: asked at render, the server and the browser could answer differently.

### `const headingClass =`

The section's face, or the kit's heading: smaller when nested.

### `return (`

One frame for both cases.

### `<Frame`

The frame element.

### `{...(nested ? { "aria-labelledby"`

Nested: a section named by its heading, so it is a region a screen reader lists. As the page: the skip link's id and focus target.

### /^\s*className=\{$/

Nested, the section sits in the page's flow; as the page, it centres a narrow column.

### `data-testid={isNotFound`

A test id per kind, and the variant as an attribute.

### `{nested ? (`

The heading's level follows the frame: an `<h2>` under the page's `<h1>`.

### `<h2 id="status-page-title"`

The id the section's `aria-labelledby` points at.

### `<h1 className={headingClass}>`

As the page: its one `<h1>`.

### /^\s*<p$/

The explanation.

### `{...(isNotFound ? {} : { role: "alert"`

A failure is an alert, read out as it appears; its code goes on as `data-error-code` ("UNKNOWN" when there is none).

### `{message ?? text()}`

The error's own message (`errorMessage`, already localized), or the variant's text.

### `{reference ? (`

The reference, in a monospace face: what a user reads out to support, and what finds the request in the logs.

### `<div className="flex flex-wrap gap-2">`

The buttons.

### `{next === "sign-in" || next === "sign-in-again" ? (`

Sign in: a link to the sign-in page.

### `search={{`

With `redirect`: after signing in, back here.

### `...(next === "sign-in-again" ? { reason:`

A session that ended says so on the sign-in page.

### `{next === "sign-in" ? m.error_sign_in()`

"Sign in" or "Sign in again".

### `) : next === "back" ? (`

Go back: a button, since it is an action.

### `) : next === "retry" ? (`

Try again.

### `<Button asChild variant="outline">`

Always, last: home. The section's home when it has its own (a product's start page), the site's otherwise.

## src/components/errors/error-page.tsx
<!-- lines: all -->

### `import { onlineManager, useQueryErrorResetBoundary }`

Query's online state and its error reset, the router's error props, the app's errors, the error reporter, the messages, the status page.

### `const messages: Record<AppErrorCode`

Every error code's text. A `Record` over the codes: a new code without a text fails the type check.

### `VALIDATION: m.error_bad_request,`

A form shows the fields' own errors; reaching a page, a validation error is a bad request.

### `UPSTREAM_UNAVAILABLE:`

A service the server calls is down, or too slow.

### `Localized user-facing text for any error.`

What the user reads, for any error. The server's own messages are never shown: they are for the logs.

### `export const errorMessage =`

Takes anything thrown.

### `if (!isAppError(error)) return m.error_internal();`

Not an `AppError` (a crash, a network failure): "Something went wrong".

### `if (error.reason === "stale")`

A reason is more precise than a code: a stale version, a second factor needed, an ended session, maintenance, a feature turned off. A product may add reasons of its own here, on lines `pnpm strip-demo` removes with it.

### `return error.fieldErrors?.[FORM_ERROR_KEY]`

A form-level message the server wrote for the user (already localized), else the code's text.

### `const byCode:`

The codes with a page of their own. `Partial`: the rest are "internal".

### `The page a failure gets (decision 0308)`

The variant for an error: the reason first, then the code.

### `export const statusVariantOf =`

`online` is passed in, so the function stays pure and testable.

### `if (!isAppError(error)) return online ?`

Not an `AppError` while offline: the request never left, so say "offline", not "something broke".

### `if (error.reason === "session-ended" || error.reason`

The reasons that are variants of their own.

### `return byCode[error.code] ?? "internal";`

Else by code, else a crash.

### `Route error boundary: the status page`

The router's error component: every route that throws lands here, unless it has its own.

### `export function ErrorPage(`

The router gives the error and a reset.

### `const router = useRouter();`

To reload the route's data on retry.

### `const queryErrorReset =`

Query's error reset: a query that threw stays in error until it is reset.

### `const code = isAppError(error)`

The code, for the attribute.

### `const variant = statusVariantOf(error, typeof window`

On the server, online is assumed: the server can't be offline from itself.

### `// Render/loader errors in the browser.`

Report the error to Sentry.

### `if (!isAppError(error) && variant !== "offline")`

Only real failures: an `AppError` is expected or the server reported it, and offline is not a bug.

### `const retry = () => {`

"Try again" resets the failed queries, then the boundary, then reruns every loader.

### `queryErrorReset.reset();`

In that order: the queries first, so the page that renders again asks for them again instead of throwing the old error.

### /^\s*return \($/

The status page, filled in.

### `variant={variant}`

The variant from the error.

### `message={variant === "offline"`

The error's own words, except offline, where the variant's text says it best.

### `code={code}`

The code, the error's request id, and the retry.

## src/components/errors/pending-page.tsx
<!-- lines: all -->

### `import { type ComponentType`

A context, the skip link's target, a spinner, the messages.

### `What a section shows while one of its pages loads`

The router's default pending page, adjusted by the section it appears in (decision 0201).

### `type SectionPendingValue = {`

What a section can say.

### `The section's own pending view`

Its own view, drawn in place of the default.

### `The layout renders`

Or only that it has drawn the `<main>` already.

### `const SectionPendingContext =`

Empty by default: no section, the default page.

### `Gives a section's pending pages their frame`

A section's layout wraps its outlet in it.

### `return <SectionPendingContext value=`

The value, provided.

### `The status itself: a spinner`

The words, said once.

### `<output className=`

An `<output>` is a live region: a screen reader reads "Loading…" when it appears.

### `<Spinner aria-hidden`

The spinner is for the eye only.

### `{m.pending_loading()}`

"Loading…".

### `Shown when a route's loader takes longer`

The router shows it only after its pending delay: a fast page never flashes it.

### `export function PendingPage()`

No props: the router renders it.

### `const { component: Section, insideMain }`

What the section said.

### `if (Section) return <Section />;`

The section's own view (the portfolio draws its own).

### `if (insideMain) {`

Inside a `<main>` already: the status in a block, marked busy.

### `<div className="w-full py-16" aria-busy="true">`

`aria-busy` tells assistive technology the region is still filling.

### `<main {...MAIN_CONTENT}`

Else, the page's own `<main>`, the skip link's target, busy.

## src/components/errors/not-found-page.tsx
<!-- lines: all -->

### `import { StatusPage }`

The status page.

### `The router's 404`

The router renders a `notFoundComponent` with props of its own, so a wrapper with none.

### `export function NotFoundPage()`

The "not-found" variant, nothing else.

## src/components/errors/section-home.tsx
<!-- lines: all -->

### `import { createContext, type ReactElement`

A context and two types.

### `Where a section's status pages send people "home"`

A product's 404 should send people to the product's start page, in its face, not to the portfolio.

### `export type SectionHomeValue =`

The link element itself, and the heading's class.

### `The section's value, read by`

`null` outside a section: the status page then uses the site's home and the kit's heading.

### `What a section of its own wraps its frame in`

The provider, for a product's layout. `@public` tells Knip the export is meant to be used even where nothing in the core uses it: the products that do can be stripped.

### /^\s*link: ReactElement;$/

The props' types.

### `return <SectionHomeContext value=`

The value, provided to the frame inside it.

## src/components/ui/button.tsx
<!-- lines: all -->

### `import { cva, type VariantProps }`

`cva` (class-variance-authority) builds a function from a base class and named variants; `VariantProps` reads that function's options as a type.

### `import { Slot } from "radix-ui";`

Radix's `Slot`: renders its child instead of its own element, merging the props onto it.

### `import type * as React from "react";`

React's types only, and `cn`.

### `const buttonVariants = cva(`

The base classes every button has, then the variants.

### `"inline-flex shrink-0`

A row with a gap, centred, never wrapping; the focus ring; disabled half-transparent and unclickable; `aria-invalid` red; an icon inside at 1 rem unless it says its own size.

### `variants: {`

Two dimensions: what the button is, and how big.

### `default: "bg-primary`

The main action: the accent's fill.

### `destructive:`

A delete: red, a little darker in the dark theme.

### `outline:`

A secondary action with a border.

### `secondary: "bg-secondary`

A quieter fill.

### `ghost: "hover:bg-accent`

No fill until hovered: toolbars and menus.

### `link: "text-primary`

Looks like a link, still a button.

### `size: {`

The sizes.

### `default: "h-(--control-height)`

The default height is the density's variable: a compact density makes every control shorter at once. With an icon, less padding on that side.

### `xs: "h-6`

Extra small, for a mark inside a row (`WriteMark`'s Retry).

### `sm: "h-[calc(`

Small: a quarter rem shorter than the control height.

### `lg: "h-10`

Large.

### `icon: "size-(--control-height)",`

Square icon buttons at the control height.

### `"icon-xs":`

And at the other sizes.

### `defaultVariants: {`

A button that names neither is the default at the default size.

### `function Button({`

The props, with the defaults.

### `}: React.ComponentProps<"button"> &`

Everything a `<button>` takes, the two variants, and `asChild`.

### `const Comp = asChild ? Slot.Root : "button";`

`asChild`: the button's classes on the child instead, a link that looks like a button (`<Button asChild><Link …/></Button>`), still one element.

### `return (`

The element.

### `data-slot="button"`

Attributes naming the part, the variant and the size, for CSS that styles a button by where it sits.

### `className={cn(buttonVariants(`

The variant's classes, the caller's last: `cn` merges them so the caller's wins on a clash.

### `export { Button, buttonVariants };`

The class function is exported too, for an element that must look like a button without being one.

## src/components/ui/tooltip.tsx
<!-- lines: all -->

### `import { Tooltip as TooltipPrimitive }`

Radix's tooltip, React's types, `cn`.

### `function TooltipProvider(`

The provider, opening at once by default (Radix waits 700 ms).

### `function Tooltip({`

Radix's root, with a `data-slot` added.

### `function TooltipTrigger(`

The trigger, the same way.

### `function TooltipContent({`

The content: the props Radix's content takes, with no offset by default.

### /^\s*return \($/

In a portal: drawn at the end of `<body>`, so no `overflow: hidden` clips it.

### `<TooltipPrimitive.Content`

The content, with its slot and offset.

### `className={cn(`

The look: the foreground's colour as the background (a dark chip on a light page), small text.

### `"z-50 w-fit origin-(--radix-tooltip`

Animations in and out from the side it opens on: Radix sets `data-side` and `data-state`, and the classes key off them. The caller's class is last.

### `<TooltipPrimitive.Arrow`

The arrow, in the same colour.

### `export { Tooltip, TooltipContent`

The four parts.

## src/components/ui/card.tsx
<!-- lines: all -->

### `import type * as React`

React's types and `cn`.

### `function Card({ className, ...props }`

A card is a `<div>` with the card's surface: a border, a radius, a small shadow, a column with gaps.

### `"flex flex-col gap-6 rounded-xl`

The classes, the caller's merged last.

### `function CardHeader(`

The header: a grid that puts an action beside the title when there is one.

### `"@container/card-header grid`

`has-data-[slot=card-action]`: a second column only if a child is a `CardAction`. `[.border-b]`: padding below only when the caller adds a border.

### `function CardTitle(`

A `<div>`, not a heading: the page decides whether a card's title is a heading, and at which level.

### `function CardDescription(`

Muted, small.

### `function CardAction(`

The action, top right.

### `"col-start-2 row-span-2`

The second column, beside both the title and the description.

### `function CardContent(`

The body, with the card's padding.

### `function CardFooter(`

The footer: a row, padding above only with a border.

### `export { Card, CardAction`

The seven parts.

## src/lib/safe-html.ts
<!-- lines: all -->

### `HTML that has been through the server-side rich-text sanitizer`

A type for sanitized HTML.

### `The brand only exists at compile time`

A branded type: a `string` with a property no value has. Only a cast makes one, and only the sanitizer casts, so nothing else can hand `RichTextContent` a plain string.

### `export type SafeHtml =`

At run time it is a string; the brand is gone.

## src/server/rich-text/sanitize.ts#allowlist
<!-- lines: all -->

### `const UUID =`

A UUID's shape.

### `const isMention =`

A mention: a `span` marked as one, whose id is a UUID.

### `Allowlist matching exactly what the RichTextField toolbar can produce`

Allow what the editor can make, nothing more: a tag the toolbar can't produce never came from the editor.

### `Disallowed tags are unwrapped`

A tag not allowed is removed and its text kept; a script's or a style's content is dropped whole.

### `const OPTIONS: sanitizeHtml.IOptions = {`

`sanitize-html`'s options.

### `allowedTags: [`

Paragraphs and breaks, bold, italic, underline, strike, code, two heading levels, lists, quotes, a rule, links, and `span` for mentions.

### `// rel/target are listed`

Why `rel` and `target` are allowed on a link: the transform below sets them before attributes are filtered.

### `// A span is only ever a mention node`

A span is allowed only as a mention.

### `allowedAttributes: {`

A link's address, a list's start, a mention's data. No `style`, no `on…` handler, no `class` but one.

### `allowedClasses:`

The one class: `mention`, on a span.

### `allowedSchemes: ["http"`

A link goes to the web or to an email address. `javascript:` and `data:` are not schemes it allows.

### `allowedSchemesAppliedToAttributes`

The scheme check applies to `href`.

### `allowProtocolRelative: false,`

`//evil.example` is refused too: it is a full address in disguise.

### `disallowedTagsMode: "discard",`

Discard a disallowed tag, keeping its text.

### `transformTags: {`

Every link gets `rel="noopener noreferrer nofollow"` and opens in a new tab: the page it opens can't reach back to this one, isn't told where the visitor came from, and gets no ranking from it.

### `// A link whose href was removed`

Two filters after the rest.

### `exclusiveFilter: (frame) =>`

A link with no address left becomes its text; a span that isn't a well-formed mention loses its tag and keeps its text.

### `Sanitize rich-text HTML.`

When: before storing, and again before sending stored HTML to a page, for rows written some other way.

### `export const sanitizeRichText =`

The one function that makes a `SafeHtml`: the cast is here, and nowhere else.

## src/components/rich-text-content.tsx
<!-- lines: all -->

### `import type { SafeHtml }`

The type, the Trusted Types policy, `cn`.

### `Typography for editor output`

One set of classes for the editor and the page that shows its output: what you type looks as it will be read.

### `"text-sm leading-relaxed`

Small text, airy lines, and a gap between neighbouring blocks.

### `"[&_h2]:font-semibold`

The two heading levels.

### `"[&_ul]:list-disc`

Lists with their markers, indented at the start side.

### `"[&_blockquote]:border-s-2`

A quote: a rule at the start side, muted.

### `"[&_a]:text-primary`

Links underlined in the accent; inline code and code blocks on the muted surface, a block scrolling sideways; a rule with its own margin.

### `// A mention`

A mention: a person's name on the accent's background.

### `Renders sanitized rich text.`

The one place the app sets `innerHTML`, and the type is why it is safe.

### `it passes as TrustedHTML`

The CSP requires Trusted Types: the browser refuses a plain string to `innerHTML`. The `safe-html` policy turns a `SafeHtml` into a `TrustedHTML` (decision 0375).

### `export function RichTextContent({`

The HTML, a class, and whether to drop the typography.

### `html: SafeHtml;`

`SafeHtml`, not `string`: passing raw input fails the type check.

### `Leave out the default typography`

A section with its own typography opts out.

### `return (`

A `<div>`.

### `className={unstyled ?`

The typography and the caller's class, or the caller's alone.

### `// biome-ignore lint/security/noDangerouslySetInnerHtml`

The lint rule's suppression, with its reason, as the standard requires.

### `dangerouslySetInnerHTML={{ __html: trustedSafeHtml(html) }}`

The HTML, through the policy.

## src/components/forms/fields/rich-text-field.tsx
<!-- lines: all -->

### `import { ClientOnly }`

`ClientOnly` from the router, `lazy` and `Suspense`, the field's frame from the form kit (the lesson "The form kit").

### `import { RICH_TEXT_SURFACE`

The classes the editor and its placeholder share, and the mention type.

### `// Tiptap/ProseMirror need the DOM`

The editor can't render on the server, and it is heavy: a chunk of its own, loaded in the browser. Until then, a placeholder of the same size.

### `const RichTextEditor = lazy(`

`lazy` over a dynamic import: the editor's module is the default export of its own file.

### `function RichTextPlaceholder(`

The placeholder: the editor's frame, empty.

### `className={cn("rounded-md border shadow-xs", invalid`

The same border, red when invalid.

### `<div className={RICH_TEXT_TOOLBAR} aria-hidden />`

An empty toolbar of the toolbar's height.

### `<output id={id}`

"Loading the editor…" where the text will be, with the field's id: the label points at something on the server's page too.

### `What a RichTextField takes`

The base field props and who `@` suggests.

### `suggests; their ids end up in the HTML`

A mention's id goes into the HTML; the server reads it back (`mentionedIds`) to notify that person.

### `Tiptap editor with a formatting toolbar.`

What it stores: HTML, or "" when empty. The HTML is untrusted until the server has sanitized it.

### `export function RichTextField(`

The props every field takes.

### `const a11y = useFieldA11y(label);`

The field's ids, its errors and whether it is invalid (the lesson "The form kit").

### `const labelId =`

An id for the label: the editor is a `contenteditable`, not an input, so it is named with `aria-labelledby`.

### `const placeholder = <RichTextPlaceholder`

One placeholder for both waits, then the field.

### `<Field data-invalid=`

The field's frame.

### `<FieldLabel id={labelId}>`

The label, with "optional" when it is.

### `<ClientOnly fallback={placeholder}>`

On the server and during hydration: the placeholder.

### `<Suspense fallback={placeholder}>`

In the browser, while the chunk loads: the placeholder.

### `<RichTextEditor`

The editor, with the field's id and its label's.

### `describedBy={a11y.describedBy(`

The ids of the description and the error, as `aria-describedby`.

### /^\s*invalid=\{a11y\.invalid\}$/

Whether invalid, and the people to mention.

### `<FieldMessages`

The description and the errors under the field.

## src/components/forms/fields/rich-text-editor.tsx#extensions
<!-- lines: all -->

### `// Module-level so useEditor's`

The extensions are created once, at module level: `useEditor` compares its options on every render, and a new array each time would look like a change. They make the same document the sanitizer allows.

### `const EXTENSIONS = [`

Two extensions.

### `StarterKit.configure({`

Tiptap's StarterKit: paragraphs, marks, lists, quotes, code, history, links.

### `heading: { levels: [2, 3] },`

Headings at levels 2 and 3 only: the page has its `<h1>`.

### `link: { openOnClick: false`

A link isn't followed on click while editing; a typed address becomes a link; only the schemes the sanitizer allows.

### `// Ctrl/⌘ Enter sends the form`

An extension of the app's own, with a high priority, so it runs before StarterKit's own Mod+Enter.

### `addKeyboardShortcuts: () => ({`

Mod+Enter, as in every other field.

### `const form = editor.view.dom.closest("form");`

The form around the editor; none, and the key is left to the others.

### `form.requestSubmit();`

Submit as the Submit button would, validation included, and say the key was handled.

### `The editor's document from the field's HTML.`

Why the document is parsed here: Tiptap would parse the string with `DOMParser`, which Trusted Types refuse.

### `const toDocument =`

The inert-HTML policy parses it (no script runs, no image loads), and ProseMirror reads the document from the nodes.

## src/components/forms/fields/rich-text-editor.tsx#editor
<!-- lines: all -->

### `What the rich-text editor takes`

The props the field passes.

### `id: string;`

The ids to wire to the label and the messages, and whether invalid.

### `without it there are no mentions`

The people `@` suggests.

### `Client-only (loaded lazily by RichTextField).`

Never rendered on the server.

### `export default function RichTextEditor(`

The default export: what `lazy` loads.

### `const field = useFieldContext<string>();`

The form field it edits, from the form kit's context.

### `const value = field.state.value ?? "";`

The field's HTML.

### `const latest = useRef(field);`

The latest field in a ref: the editor's callbacks are set once, and must reach today's field, not the first render's.

### `const people = useRef(mentions);`

The same for the people to mention.

### `// Created once: useEditor compares`

The extensions, with mentions when there are people: in state, so the array is made once.

### `const [initial] = useState(`

The first document, parsed once.

### `const editor = useEditor({`

The editor.

### `// Required for SSR setups`

`immediatelyRender: false`: never create the editor during a render (it is created after mount). Then the extensions.

### `// Only read when the editor is created`

The first document.

### `// Without deps, useEditor re-applies`

The attributes of the editable element, applied again on every render, so they follow the field's state.

### `role: "textbox",`

A multi-line text box, for assistive technology: a `contenteditable` says nothing by itself.

### `"aria-labelledby": labelId,`

Named by the label, described by the messages, invalid when invalid.

### `class: cn(richTextClass`

The output's typography, the surface's padding, and no outline (the frame draws the focus).

### `onUpdate: ({ editor: current })`

Every change goes to the field as HTML, or "" when empty, so a required check sees an empty editor as empty.

### `onBlur: () =>`

Leaving marks the field touched, as an input's blur does.

### `// Resync when the value changes from outside`

A reset or a value set from code: put it in the editor.

### `const current = editor.isEmpty`

Only when it differs from what the editor has (otherwise every keystroke would reset the cursor), and without firing `onUpdate`.

### /^\s*return \($/

The frame.

### `"rounded-md border shadow-xs focus-within`

The input's look: a border, the focus ring when anything inside has the focus, red when invalid.

### `{editor ? <Toolbar editor={editor} />`

The toolbar once the editor exists; until then, an empty bar of the same height.

### `{editor ? <EditorContent`

The editable surface; until then, an empty one: nothing moves when the editor arrives.
