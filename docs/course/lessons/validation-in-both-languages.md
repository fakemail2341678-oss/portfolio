# Validation in both languages

One schema validates a form in the browser and the same input again on the server, and each says what is wrong in the user's language. This lesson reads how: Zod configured for the CSP, the shared field schemas in `src/lib/validation.ts` with their messages, and the step that turns Zod's issues into the field errors a form shows.

## Zod, configured

<!-- code: src/lib/zod.ts -->

That is why every file imports `"zod"` and never `"zod/v4"` (CLAUDE.md, MUST 7 and NEVER 8): the alias is what makes this file run first.

## Messages at the time of the check

<!-- code: src/lib/validation.ts#text -->

```quiz message-function
Why is each message passed as `error: () => m.validation_required()` and not `error: m.validation_required()`?
- [ ] Zod only takes functions
- [x] The message is made when the check runs, in that request's language; called once, at module load, it would freeze the first request's language on the server
- [ ] A function is cheaper to store than a string

The schema is built once, when its module loads, and serves every request after. A function asks Paraglide for the message each time, so a Nepali user gets Nepali and the next English user English (CLAUDE.md, NEVER 4).
```

## A password

<!-- code: src/lib/validation.ts#password -->

## Files

<!-- code: src/lib/validation.ts#files -->

## Issues to field errors

<!-- code: src/lib/errors.ts#field-errors -->

The server's `zodInput` (`src/functions/_lib/validator.ts`, "A page, from the address to the HTML") answers a failed input with `VALIDATION` and these field errors; the form puts each under its field (`server-errors.ts`, "The form kit").
