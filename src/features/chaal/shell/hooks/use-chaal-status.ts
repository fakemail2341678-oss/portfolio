import { useQuery } from "@tanstack/react-query";
import { chaalStatusQueryOptions } from "@/features/chaal/queries";
import type { ChaalStatus } from "@/features/chaal/schema";

/**
 * Chaal's status (the admin's switches, whether this visitor may connect, the notice), or
 * undefined when it could not be read: every reader then takes its default (a switch on).
 * The `_chaal` layout's loader reads it for every page, so this asks the server for nothing.
 */
export function useChaalStatus(): ChaalStatus | undefined {
	// useQuery: the layout's loader read it for every page, letting a failure leave the defaults, which useSuspenseQuery would turn into the page's error.
	const { data } = useQuery(chaalStatusQueryOptions());
	return data;
}
