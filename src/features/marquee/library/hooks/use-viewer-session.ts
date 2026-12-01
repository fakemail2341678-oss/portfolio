import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { errorMessage } from "@/components/errors/error-page";
import { authErrorMessage } from "@/features/auth/lib/errors";
import { useSession } from "@/hooks/use-session";
import { setGuestScope } from "@/lib/guests";
import { refreshAuth } from "@/lib/session";
import { m } from "@/paraglide/messages";
import { clearLocalProgress, hasLocalProgress, readLocalProgress } from "../lib/local";
import { refreshLibrary } from "../lib/refresh";
import { marqueeLibraryMutations } from "../queries";

/**
 * Marquee's sessions (PLAN 12.5, "Guests"; decision 0236). Watching needs none: progress
 * stays in the browser. A library action (a mark, *Remove*, *Rewatch*) needs one, so it
 * starts a guest first, scoped to Marquee (`guest_scope`), and the browser's progress is
 * brought in once a session exists, however it started.
 */

/** The longest position or length the server takes (a day). */
const MAX_SECONDS = 86_400;

/**
 * Brings the browser's progress into the session's profile, once, then forgets it: through
 * the write hook, waiting (nothing on the page shows it; a repeat changes nothing, since newer
 * entries win). Quiet when it fails: the browser keeps its progress for the next page. The
 * caller refreshes what it needs (a player's page must not read its title again).
 */
function useImportLocal() {
	const write = useCrudMutation(marqueeLibraryMutations.importProgress(), { invalidate: [], onFailure: () => {} });
	return async (): Promise<void> => {
		const entries = readLocalProgress();
		if (entries.length > 0) {
			await write.mutateAsync({
				entries: entries.map((entry) => ({
					media: entry.media,
					id: entry.id,
					...(entry.media === "tv" ? { season: entry.season ?? 1, episode: entry.episode ?? 1 } : {}),
					// What a browser kept is checked as the server will: one odd entry must not refuse them all.
					watched: Math.min(MAX_SECONDS, Math.max(0, entry.watched)),
					duration: entry.duration !== null && entry.duration > 0 ? Math.min(MAX_SECONDS, entry.duration) : null,
					updatedAt: Math.round(entry.updatedAt),
				})),
			});
		}
		clearLocalProgress();
	};
}

/** In the frame: a session that appears (sign-in, sign-up, a guest) takes this browser's progress. */
export function useImportLocalProgress() {
	const session = useSession();
	const queryClient = useQueryClient();
	const importLocal = useImportLocal();
	const running = useRef(false);
	const signedIn = Boolean(session);
	useEffect(() => {
		if (!signedIn || running.current || !hasLocalProgress()) return;
		running.current = true;
		importLocal()
			.then(() => refreshLibrary(queryClient))
			.then(() => {
				running.current = false;
			})
			// Kept for the next visit, and not tried again in this one: the same entries would be refused again,
			// and this effect runs with every render of the write.
			.catch(() => {});
	}, [signedIn, queryClient, importLocal]);
}

/** A guest being started, whichever button asked first: two quick presses start one. */
let startingGuest: Promise<boolean> | null = null;

/**
 * Returns a function that makes sure there's a session before a library write: true
 * when there is one (a guest started if needed). While a player is on the page, only the
 * auth queries refresh, so the iframe isn't remounted (PLAN 12.5, "Auth refresh").
 */
export function useEnsureViewer({ playerMounted = false }: { playerMounted?: boolean } = {}) {
	const queryClient = useQueryClient();
	const router = useRouter();
	const session = useSession();
	const importLocal = useImportLocal();
	const start = async (): Promise<boolean> => {
		try {
			const { authClient } = await import("@/lib/auth-client");
			setGuestScope("marquee");
			const { error } = await authClient.signIn.anonymous();
			if (error) {
				toast.error(error.status === 429 ? m.marquee_guest_rate_limited() : authErrorMessage(error));
				return false;
			}
		} catch (error) {
			// The chunk or the call itself failed (offline).
			toast.error(errorMessage(error));
			return false;
		}
		try {
			await importLocal();
		} catch {
			// The frame's hook tries again on the next visit.
		}
		await refreshAuth(queryClient);
		return true;
	};
	return async (): Promise<boolean> => {
		if (session) return true;
		startingGuest ??= start().finally(() => {
			startingGuest = null;
		});
		const started = await startingGuest;
		if (started && !playerMounted) await router.invalidate();
		return started;
	};
}

/**
 * Sends a library write once there's a session (decision 0333): at once with one, after
 * starting a guest without; `starting` while the guest starts.
 */
export function useWithViewer(playerMounted = false) {
	const session = useSession();
	const ensureViewer = useEnsureViewer({ playerMounted });
	const [starting, setStarting] = useState(false);
	const withViewer = async (send: () => void) => {
		if (session) {
			send();
			return;
		}
		setStarting(true);
		try {
			if (await ensureViewer()) send();
		} finally {
			setStarting(false);
		}
	};
	return { starting, withViewer: (send: () => void) => void withViewer(send) };
}
