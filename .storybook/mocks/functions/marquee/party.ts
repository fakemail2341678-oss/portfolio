import { fn } from "storybook/test";
import type { PartyConnection, PartyJoin, PartyPulse } from "../../../../src/features/marquee/party/types";

// Stand-ins for src/functions/marquee/party.ts: no realtime service in the workshop.
const connection: PartyConnection = { token: "", channel: "", clientId: "", relayUrl: null };

export const createMarqueeParty = fn(async () => ({ code: "" })).mockName("createMarqueeParty");
export const joinMarqueeParty = fn(
	async (): Promise<PartyJoin> => ({
		memberId: "",
		name: "",
		joinedAt: 0,
		hostMemberId: "",
		sourceId: null,
		snapshot: { state: "lobby", position: 0, at: 0 },
		connection,
		now: 0,
	}),
).mockName("joinMarqueeParty");
export const getMarqueePartyToken = fn(async (): Promise<PartyConnection> => connection).mockName(
	"getMarqueePartyToken",
);
export const pulseMarqueeParty = fn(async (): Promise<PartyPulse> => ({ now: 0, hostMemberId: "" })).mockName(
	"pulseMarqueeParty",
);
export const leaveMarqueeParty = fn(async () => ({ ok: true as const })).mockName("leaveMarqueeParty");
export const setMarqueePartySource = fn(async () => ({ ok: true as const })).mockName("setMarqueePartySource");
export const claimMarqueeParty = fn(async () => ({ hostMemberId: "" })).mockName("claimMarqueeParty");
export const stopMarqueeParty = fn(async () => ({ ok: true as const })).mockName("stopMarqueeParty");
