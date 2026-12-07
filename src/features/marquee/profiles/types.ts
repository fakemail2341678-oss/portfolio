import type { Locale } from "@/paraglide/runtime";
import type { KidsCap } from "../lib/kids";
import type { ProfileAvatar } from "./lib/options";

/** What the profiles page receives (decision 0240). */

export type ProfileSummary = {
	id: string;
	name: string;
	avatar: string | null;
	kids: boolean;
	/** A kids' profile's own cap; null follows the admin's (`defaultCap`). */
	cap: string | null;
	locked: boolean;
	region: string | null;
	audioLanguage: Locale | null;
	autoplay: boolean;
	isDefault: boolean;
};

export type ProfilesData = {
	active: string;
	/** False on a kids' profile: it can only switch. */
	canManage: boolean;
	profiles: ProfileSummary[];
	max: number;
	isGuest: boolean;
	/** The email digest; null for a guest (no email). */
	digest: boolean | null;
	defaultCap: string;
	/** TMDB's regions, named in the page's language on the server (browsers lack Nepali names). */
	regions: Array<{ code: string; name: string }>;
	/** The admin's players' languages: what an audio language can be. */
	languages: Locale[];
};

/** What the profile form sends (the server's fields; a new profile adds the browser's id). */
export type ProfileInput = {
	name: string;
	avatar: ProfileAvatar | null;
	kids: boolean;
	cap: KidsCap | null;
	region: string | null;
	audioLanguage: Locale | null;
	autoplay: boolean;
};
