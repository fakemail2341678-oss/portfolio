import "@tanstack/react-start/server-only";

/**
 * Hands a write's instant notification rows to the deliverer, after its transaction
 * committed (never inside it: `inTransaction` may run the work again). Without a deliverer
 * (tests, the daily job) they wait for the digest. Apart from ./deliver.ts, so a service
 * that calls it doesn't load the email sender (decision 0312).
 */
export function deliverAfter(deliver: ((ids: string[]) => void) | undefined, ids: ReadonlyArray<string>): void {
	if (deliver && ids.length > 0) deliver([...ids]);
}
