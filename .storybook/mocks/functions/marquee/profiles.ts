import { fn } from "storybook/test";
import type { ProfileSummary, ProfilesData } from "../../../../src/features/marquee/profiles/types";

// Stand-ins for src/functions/marquee/profiles.ts: two profiles, one of them a kids' one, and nothing saved.
const PROFILES: ProfileSummary[] = [
	{
		id: "00000000-0000-4000-8000-000000000000",
		name: "Me",
		avatar: "sun",
		kids: false,
		cap: null,
		locked: true,
		region: null,
		audioLanguage: null,
		autoplay: true,
		isDefault: true,
	},
	{
		id: "00000000-0000-4000-8000-000000000001",
		name: "Kid",
		avatar: "star",
		kids: true,
		cap: "PG",
		locked: false,
		region: null,
		audioLanguage: null,
		autoplay: true,
		isDefault: false,
	},
];

export const getMarqueeProfiles = fn(
	async (): Promise<ProfilesData> => ({
		active: PROFILES[0]?.id ?? "",
		canManage: true,
		profiles: PROFILES,
		max: 5,
		isGuest: false,
		digest: false,
		defaultCap: "PG",
		regions: [
			{ code: "IN", name: "India" },
			{ code: "US", name: "United States" },
		],
		languages: ["en", "ne"],
	}),
).mockName("getMarqueeProfiles");
export const createMarqueeProfile = fn(async (): Promise<ProfileSummary> => PROFILES[1] as ProfileSummary).mockName(
	"createMarqueeProfile",
);
export const updateMarqueeProfile = fn(async (): Promise<ProfileSummary> => PROFILES[1] as ProfileSummary).mockName(
	"updateMarqueeProfile",
);
export const deleteMarqueeProfile = fn(async () => ({ ok: true as const })).mockName("deleteMarqueeProfile");
export const setMarqueeProfilePin = fn(async () => ({ ok: true as const })).mockName("setMarqueeProfilePin");
export const setMarqueeActiveProfile = fn(async () => ({ ok: true as const })).mockName("setMarqueeActiveProfile");
export const setMarqueeDigest = fn(async () => ({ ok: true as const })).mockName("setMarqueeDigest");
