import { sourceOf } from "../source.ts"; // @apps
import type { ProjectRecord } from "../types.ts";

/** Habits, the habit tracker at /apps (decision 0193). */
export const habits = {
	slug: "habits",
	title: "Habits",
	client: { en: "Own product", ne: "आफ्नै प्रोडक्ट" },
	year: 2026,
	disciplines: ["frontend", "backend"],
	role: { en: "Design and engineering", ne: "डिजाइन र इन्जिनियरिङ" },
	duration: { en: "Built in 2026", ne: "२०२६ मा बनेको" },
	summary: {
		en: "A habit tracker: a tap to check in, streaks on calendar days, the best streak and a year of check-ins as a heatmap.",
		ne: "बानी ट्र्याकर: एक ट्यापमा चेक-इन, क्यालेन्डरका दिनमा स्ट्रिक, सबैभन्दा लामो स्ट्रिक र वर्षभरिका चेक-इनको हिटम्याप।",
	},
	stack: ["TanStack Start", "React", "TanStack DB", "PostgreSQL", "Drizzle"],
	featured: false,
	cover: { motif: "waves", glyph: "H" },
	appSlug: "habits", // @apps
	links: [],
	// apps:start
	source: sourceOf(
		"src/features/apps/habits",
		"docs/guides/apps.md",
		"docs/decisions/04-portfolio-and-apps.md#0193-habits-streaks-on-calendar-days-in-kathmandu-a-server-drawn-heatmap-optimistic-check-ins",
	),
	// apps:end
	metrics: [
		{ value: 53, format: "number", label: { en: "Weeks in the heatmap", ne: "हिटम्यापका हप्ता" } },
		{ value: 20, format: "number", label: { en: "Habits a person can track", ne: "एक जनाले ट्र्याक गर्न सक्ने बानी" } },
	],
	body: [
		{
			kind: "chapter",
			title: { en: "What it is", ne: "यो के हो" },
			body: [
				{
					en: "Each habit has the weekdays it is due and a daily target. A tap checks in and the count shows at once; the streak, the best streak and the rate over thirty days follow from every check-in.",
					ne: "हरेक बानीका आफ्नै गर्नुपर्ने हप्ताका दिन र दैनिक लक्ष्य हुन्छन्। एक ट्यापले चेक-इन गर्छ र गन्ती तुरुन्तै देखिन्छ; स्ट्रिक, सबैभन्दा लामो स्ट्रिक र तीस दिनको दर हरेक चेक-इनबाट निकालिन्छन्।",
				},
			],
		},
		{
			kind: "chapter",
			title: { en: "Streaks on calendar days", ne: "क्यालेन्डरका दिनमा स्ट्रिक" },
			body: [
				{
					en: "Streaks are worked out on dates, not timestamps, in Nepal's time zone: a day a habit isn't due neither counts nor breaks it, and today stays open until it ends. The heatmap is SVG drawn on the server, fifty-three weeks by seven days.",
					ne: "स्ट्रिक टाइमस्ट्याम्पमा होइन, मितिमा, नेपालको समय क्षेत्रमा निकालिन्छ: बानी गर्नु नपर्ने दिनले न गन्ती बढाउँछ न स्ट्रिक तोड्छ, र आजको दिन नसकिँदासम्म खुला रहन्छ। हिटम्याप सर्भरमै बनेको SVG हो, त्रिपन्न हप्ता र सात दिनको।",
				},
			],
		},
		{
			kind: "chapter",
			title: { en: "A tap that shows at once", ne: "तुरुन्तै देखिने ट्याप" },
			body: [
				{
					en: "A check-in is an optimistic write: the day's count changes as you tap, the server is told one write at a time per day, and a refused write is rolled back with a message. The new streak comes with the refresh after the save.",
					ne: "चेक-इन आशावादी लेखन हो: ट्याप गर्नासाथ दिनको गन्ती बदलिन्छ, सर्भरलाई एक दिनमा एक पटकमा एउटा लेखन पठाइन्छ, र अस्वीकार भएको लेखन सन्देशसहित फर्काइन्छ। नयाँ स्ट्रिक सेभपछिको रिफ्रेससँग आउँछ।",
				},
			],
		},
		{
			kind: "chapter",
			title: { en: "Trying it", ne: "चलाएर हेर्ने" },
			body: [
				{
					en: "Visitors try it without an account: a guest gets three sample habits with two months of check-ins in their language, kept if they sign up and deleted after a week if they don't.",
					ne: "आगन्तुकले खाता बिना चलाएर हेर्न सक्छन्: अतिथिले आफ्नै भाषामा दुई महिनाका चेक-इनसहित तीनवटा नमुना बानी पाउँछन्, साइन अप गरे रहन्छन्, नगरे एक हप्तापछि मेटिन्छन्।",
				},
			],
		},
		{
			kind: "screens",
			shots: [{ screen: "habits-overview", caption: { en: "Today's habits", ne: "आजका बानी" } }],
		},
	],
} satisfies ProjectRecord;
