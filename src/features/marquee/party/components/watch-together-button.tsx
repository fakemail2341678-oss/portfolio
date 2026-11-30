import { useNavigate } from "@tanstack/react-router";
import { UsersIcon } from "lucide-react";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import { useWithViewer } from "../../library/hooks/use-viewer-session";
import { marqueeLinks } from "../../links";
import type { WatchPageData } from "../../player/lib/watch-types";
import { marqueePartyMutations } from "../queries";

/**
 * *Watch together* on the watch page's bar (PLAN Task 69a, decision 0243): makes a party on
 * this title, starting a Marquee guest first when there's no session, and opens its page. The
 * party starts where the host is.
 */
export function WatchTogetherButton({
	data,
	position,
}: {
	data: Extract<WatchPageData, { configured: true }>;
	position: number;
}) {
	const navigate = useNavigate();
	const { starting, withViewer } = useWithViewer(true);
	// Waits (decision 0333): the room is the server's to make, and its page opens with its code.
	const creating = useCrudMutation(marqueePartyMutations.create(), { invalidate: [] });
	const create = () =>
		withViewer(() =>
			creating.mutate(
				{
					media: data.title.media,
					id: data.title.id,
					...(data.episode ? { season: data.episode.season, episode: data.episode.episode } : {}),
					position: Math.floor(position),
					locale: getLocale(),
				},
				{ onSuccess: ({ code }) => void navigate(marqueeLinks.party(code)) },
			),
		);
	return (
		<Button
			variant="ghost"
			size="sm"
			onClick={create}
			disabled={starting || creating.isPending}
			data-testid="watch-together"
		>
			<UsersIcon aria-hidden />
			{m.marquee_party_watch_together()}
		</Button>
	);
}
