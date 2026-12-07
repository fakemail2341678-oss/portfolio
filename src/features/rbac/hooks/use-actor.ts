import { useSession } from "@/hooks/use-session";
import type { Actor } from "../types";

/** The signed-in user as an actor (who is changing things), or null when signed out. */
export function useActor(): Actor | null {
	const data = useSession();
	return data ? { id: data.user.id, isAdmin: data.user.role === "admin", permissions: data.permissions } : null;
}
