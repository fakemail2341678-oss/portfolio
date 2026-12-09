import "@tanstack/react-start/server-only";
import { z } from "zod";

/**
 * Lichess's answers: OAuth, the account, and the small public answers the lab reads.
 * Kept lean, as fields.ts says.
 */

// --- OAuth and the account -------------------------------------------------------------

/** POST /api/token. */
export const tokenAnswer = z
	.object({ token_type: z.string(), access_token: z.string().regex(/^[A-Za-z0-9_]{1,512}$/), expires_in: z.number() })
	.transform((answer) => ({ token: answer.access_token, expiresInSeconds: answer.expires_in }));

/** GET /api/account. */
export const accountAnswer = z
	.object({
		id: z.string(),
		username: z.string(),
		title: z.string().nullish(),
		disabled: z.boolean().nullish(),
		tosViolation: z.boolean().nullish(),
	})
	.transform((account) => ({
		id: account.id.toLowerCase(),
		username: account.username,
		title: account.title ?? null,
		closed: account.disabled === true,
	}));

// --- Small public answers the lab reads ----------------------------------------------------

/** GET /api/puzzle/daily: the lab's public-lane check reads only the puzzle's id and rating. */
export const dailyPuzzleAnswer = z
	.object({ puzzle: z.object({ id: z.string(), rating: z.number().nullish() }) })
	.transform((answer) => ({ id: answer.puzzle.id, rating: answer.puzzle.rating ?? null }));
