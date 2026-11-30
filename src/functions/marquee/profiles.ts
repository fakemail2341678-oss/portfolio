import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { KIDS_CAPS } from "@/features/marquee/lib/kids";
import { PROFILE_AVATARS, TMDB_REGIONS } from "@/features/marquee/profiles/lib/options";
import type { ProfileSummary, ProfilesData } from "@/features/marquee/profiles/types";
import { zodInput } from "@/functions/_lib/validator";
import { clientIdSchema } from "@/lib/crud/schema";
import { requireMarqueeUser, withMarqueeServices } from "@/middleware/marquee";
import { locales } from "@/paraglide/runtime";
import * as profiles from "@/server/marquee/profiles/service";

/**
 * Marquee's profiles (PLAN Task 67, decision 0240): the picker, adding, changing and
 * deleting profiles, PIN locks, and the account's email digest. Each runs
 * `requireMarqueeUser` then `withMarqueeServices`, and acts on the caller's own profiles
 * only; a kids' profile can only switch (tests/server/marquee-access.test.ts).
 */

const locale = z.enum(locales);
const profileId = z.uuid();
const fields = {
	name: z.string().trim().min(1).max(30),
	avatar: z.enum(PROFILE_AVATARS).nullable(),
	kids: z.boolean(),
	cap: z.enum(KIDS_CAPS).nullable(),
	region: z.enum(TMDB_REGIONS as [string, ...string[]]).nullable(),
	audioLanguage: locale.nullable(),
	autoplay: z.boolean(),
};
const pin = z.string().regex(/^\d{4}$/);

export const getMarqueeProfiles = createServerFn({ method: "GET" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(z.strictObject({ locale })))
	.handler(({ data, context }): Promise<ProfilesData> => profiles.profilesPage(context, data.locale));

export const createMarqueeProfile = createServerFn({ method: "POST" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(z.strictObject({ id: clientIdSchema(), ...fields })))
	.handler(
		({ data: { id, ...fields }, context }): Promise<ProfileSummary> =>
			profiles.createProfile(context, fields, id).then(profiles.profileSummary),
	);

export const updateMarqueeProfile = createServerFn({ method: "POST" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(z.strictObject({ id: profileId, ...fields })))
	.handler(
		({ data: { id, ...fields }, context }): Promise<ProfileSummary> =>
			profiles.updateProfile(context, id, fields).then(profiles.profileSummary),
	);

export const deleteMarqueeProfile = createServerFn({ method: "POST" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(z.strictObject({ id: profileId })))
	.handler(({ data, context }): Promise<void> => profiles.deleteProfile(context, data.id));

/** Locks a profile with a PIN, changes it, or (null) unlocks it. The active profile's cookie is renewed with it. */
export const setMarqueeProfilePin = createServerFn({ method: "POST" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(z.strictObject({ id: profileId, pin: pin.nullable() })))
	.handler(({ data, context }): Promise<void> => profiles.pinProfile(context, data.id, data.pin));

/** Watches as another profile: a locked one needs its PIN (five tries per 15 minutes). */
export const setMarqueeActiveProfile = createServerFn({ method: "POST" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(z.strictObject({ id: profileId, pin: pin.optional() })))
	.handler(({ data, context }): Promise<void> => profiles.openProfile(context, data.id, data.pin));

/** The account's email digest of new episodes (decision 0241), in the page's language. Not for guests. */
export const setMarqueeDigest = createServerFn({ method: "POST" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(z.strictObject({ digest: z.boolean(), locale: z.enum(locales) })))
	.handler(
		({ data, context }): Promise<void> =>
			profiles.setDigest({ ...context, isGuest: context.viewer.isGuest }, data.digest, data.locale),
	);
