import { useQuery } from "@tanstack/react-query";
import { chaalConnectionQueryOptions } from "@/features/chaal/queries";
import type { ChaalConnection } from "@/features/chaal/schema";
import { useSession } from "@/hooks/use-session";

/**
 * The session's Lichess connection, null when it has none, or undefined without a session
 * (there is none to ask about: the call would be refused) or when it could not be read. The
 * `_chaal` layout's loader reads it for a session, so this asks the server for nothing.
 */
export function useChaalConnection(): ChaalConnection | null | undefined {
	const session = useSession();
	const { data } = useQuery({ ...chaalConnectionQueryOptions(), enabled: Boolean(session) });
	return data;
}
