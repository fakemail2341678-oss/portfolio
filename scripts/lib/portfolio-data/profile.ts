import type { ProfileRecord } from "./types.ts";

/**
 * The owner's profile (decision 0340): only what the owner gave or the repository
 * shows. What is missing is a marked placeholder ("[… to come]", the example.com
 * links) or empty, and its section hides. Edit it in the admin, or here and reseed.
 */
export const profile = {
	name: { en: "Amrit Kuikel", ne: "अमृत कुइकेल" },
	initials: "AK",
	role: { en: "Software engineer", ne: "सफ्टवेयर इन्जिनियर" },
	location: { en: "Patan Dhoka, Lalitpur", ne: "पाटन ढोका, ललितपुर" },
	timezone: "NPT · UTC+5:45",
	email: "hello@example.com",
	// No note: the hero shows availability only once the owner writes one.
	availability: { status: "open", note: { en: "", ne: "" } },
	// The admin requires these three: marked placeholders until the owner writes them.
	headline: [{ en: "[Headline to come]", ne: "[शीर्षक आउँदैछ]" }],
	intro: { en: "[Intro to come]", ne: "[छोटो परिचय आउँदैछ]" },
	manifesto: { en: "[What you care about, to come]", ne: "[तपाईंलाई के महत्त्वपूर्ण लाग्छ, आउँदैछ]" },
	bio: [{ en: "[Bio to come]", ne: "[परिचय आउँदैछ]" }],
	principles: [],
	impact: [],
	socials: [
		{ network: "GitHub", handle: "[to come]", href: "https://example.com/github" },
		{ network: "LinkedIn", handle: "[to come]", href: "https://example.com/linkedin" },
	],
	/** What this site and its products are built with (package.json). */
	toolbox: [
		"TypeScript",
		"React",
		"TanStack Start",
		"TanStack Query",
		"TanStack DB",
		"PostgreSQL",
		"Drizzle",
		"Better Auth",
		"Zod",
		"Tailwind",
		"Vite",
		"Vitest",
		"Playwright",
		"Storybook",
	],
	since: 2026,
	updated: 2026,
} satisfies ProfileRecord;
