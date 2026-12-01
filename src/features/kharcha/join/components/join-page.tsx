import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi, Link, useLocation, useNavigate } from "@tanstack/react-router";
import { CheckIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { MAIN_CONTENT } from "@/components/layout/skip-link";
import { Button } from "@/components/ui/button";
import { useSession } from "@/hooks/use-session";
import { toIsoDate } from "@/lib/i18n/date-only";
import { formatDayMonth } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { kharchaKeys } from "../../keys";
import { GroupPlate } from "../../kit/components/group-plate-icon";
import { PersonAvatar } from "../../kit/components/person-avatar";
import { kharchaLinks } from "../../links";
import { kharchaJoinQueryOptions, kharchaMutations } from "../../queries";
import { KharchaAuthFrame } from "../../shell/components/public-frame";
import type { JoinInvite } from "../../types";

const route = getRouteApi("/_kharcha/app/kharcha/join/$token");

/**
 * An invite link's page (Task 90, decision 0284): who sent it and from which group, then
 * one step. A visitor signs up or in and comes back here; a guest signs up first; a
 * signed-in account joins after a confirm (the button says as whom). A used or expired
 * link says so. Signing up with the invited address, verified, joins without the button.
 */
export function JoinPage() {
	const { token } = route.useParams();
	const { data: invite } = useSuspenseQuery(kharchaJoinQueryOptions(token));
	return <JoinView token={token} invite={invite} />;
}

/** The page for a given invite (the route's, or a story's). */
export function JoinView({ token, invite }: { token: string; invite: JoinInvite }) {
	const session = useSession();
	const location = useLocation();
	const navigate = useNavigate();
	const userId = session?.user.id ?? "";
	// Waits for the server (PLAN 15.6, decision 0329): joining merges the invited person into the
	// account, and the page it opens is the group or thread the server finds.
	const accept = useCrudMutation(kharchaMutations.acceptInvite(), { invalidate: [kharchaKeys.user(userId)] });
	const guest = session?.isAnonymous === true;
	const join = () =>
		accept.mutate(token, {
			onSuccess: (joined) => {
				toast.success(m.kharcha_join_done({ name: invite.inviter.name }));
				void navigate(joined.groupId ? kharchaLinks.group(joined.groupId) : kharchaLinks.friend(joined.inviterId));
			},
		});
	return (
		<KharchaAuthFrame>
			<main
				{...MAIN_CONTENT}
				className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-4 py-12"
				data-testid="kharcha-join"
			>
				<div className="flex items-center gap-3">
					<PersonAvatar name={invite.inviter.name} color={invite.inviter.color} size="lg" />
					{invite.group ? <GroupPlate icon={invite.group.icon} color={invite.group.color} size="lg" /> : null}
				</div>
				<div className="flex flex-col gap-2">
					<h1 className="kh-display text-kh-title">{m.kharcha_join_heading({ name: invite.inviter.name })}</h1>
					<p className="text-kh-muted">
						{invite.group
							? m.kharcha_join_group({ name: invite.inviter.name, group: invite.group.name })
							: m.kharcha_join_body({ name: invite.inviter.name })}
					</p>
				</div>

				{invite.status === "accepted" ? (
					<p
						className="rounded-md border border-kh-hair bg-kh-page px-3 py-2 text-sm"
						data-testid="kharcha-join-status"
					>
						{m.kharcha_join_used()}
					</p>
				) : invite.status === "expired" ? (
					<p
						className="rounded-md border border-kh-hair bg-kh-page px-3 py-2 text-sm"
						data-testid="kharcha-join-status"
					>
						{m.kharcha_join_expired({ name: invite.inviter.name })}
					</p>
				) : !session || guest ? (
					<div className="flex flex-col gap-3">
						<Button asChild>
							<Link {...kharchaLinks.signUp(location.href)} data-testid="kharcha-join-sign-up">
								{guest ? m.kharcha_join_sign_up_guest() : m.kharcha_join_sign_up()}
							</Link>
						</Button>
						{guest ? null : (
							<Button asChild variant="outline">
								<Link {...kharchaLinks.signIn(location.href)} data-testid="kharcha-join-sign-in">
									{m.kharcha_join_sign_in()}
								</Link>
							</Button>
						)}
						<JoinUntil expiresAt={invite.expiresAt} />
					</div>
				) : (
					<div className="flex flex-col gap-3">
						<Button onClick={join} disabled={accept.isPending} data-testid="kharcha-join-accept">
							<CheckIcon aria-hidden />
							{m.kharcha_join_as({ name: session.user.name })}
						</Button>
						<p className="text-caption text-kh-muted">{m.kharcha_join_confirm_help({ name: invite.inviter.name })}</p>
					</div>
				)}
			</main>
		</KharchaAuthFrame>
	);
}

/**
 * "The link works until 6 Dec": the day it stops in the reader's own zone. The server knows no
 * zone, so its render (and the first in the browser, which must match it) says UTC's day.
 */
function JoinUntil({ expiresAt }: { expiresAt: string }) {
	const [day, setDay] = useState(expiresAt.slice(0, 10));
	useEffect(() => setDay(toIsoDate(new Date(expiresAt))), [expiresAt]);
	return <p className="text-caption text-kh-muted">{m.kharcha_join_until({ date: formatDayMonth(day) })}</p>;
}
