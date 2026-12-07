import { useDbClient } from "@tanstack/react-db";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { kharchaMeQueryOptions } from "../../queries";
import type { Places } from "../lib/places";

/**
 * Where the caller's changes show before the server answers (`threads/lib/places.ts`, decision
 * 0328): the page's DbClient (the shell's `<DbScope>`), its QueryClient, and who the caller is
 * (the shell's loader read `me`).
 */
export function usePlaces(userId: string): Places {
	const db = useDbClient();
	const queryClient = useQueryClient();
	const { data: me } = useSuspenseQuery(kharchaMeQueryOptions(userId));
	return { db, queryClient, userId, me: me.person.id };
}
