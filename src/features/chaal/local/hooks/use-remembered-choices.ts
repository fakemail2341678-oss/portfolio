import { useState, useSyncExternalStore } from "react";
import type { output, ZodType } from "zod";
import { readLocalValue, subscribeLocal, writeLocalValue } from "../../settings/lib/local";

/**
 * A setup's choices on the play hub, remembered in this browser (Task 119a): the last ones
 * chosen, so the next game is one tap. The server's HTML and the first render use `fallback`
 * (the server can't read the browser), then the remembered ones show; a choice made here
 * holds even when storage is off. Each change is remembered as it's made.
 */
export function useRememberedChoices<S extends ZodType>(
	name: string,
	schema: S,
	fallback: output<S>,
): [output<S>, (next: output<S>) => void] {
	const key = `setup:${name}`;
	const read = (raw: unknown): output<S> | null => {
		const parsed = schema.safeParse(raw);
		return parsed.success ? parsed.data : null;
	};
	const stored = useSyncExternalStore(
		subscribeLocal,
		() => readLocalValue(key, read),
		() => null,
	);
	const [chosen, setChosen] = useState<output<S> | null>(null);
	const choose = (next: output<S>) => {
		setChosen(next);
		writeLocalValue(key, next);
	};
	return [chosen ?? stored ?? fallback, choose];
}
