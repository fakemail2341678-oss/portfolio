import { sourceOf } from "../source.ts"; // @kharcha
import type { ProjectRecord } from "../types.ts";

/** Kharcha (Part 8): the numbers are decision 0292's, measured on 10,000 expenses and with Lighthouse. */
export const kharcha = {
	slug: "kharcha",
	title: "Kharcha",
	client: { en: "Own product", ne: "आफ्नै प्रोडक्ट" },
	year: 2026,
	disciplines: ["product", "frontend", "backend"],
	role: { en: "Design and engineering", ne: "डिजाइन र इन्जिनियरिङ" },
	duration: { en: "Built in 2026", ne: "२०२६ मा बनेको" },
	summary: {
		en: "An expense tracker and bill splitter: spending with friends and groups, split any way, balances and settling up, budgets and recurring expenses.",
		ne: "खर्च ट्र्याकर र बिल बाँड्ने एप: साथी र समूहसँगको खर्च, जसरी पनि बाँडफाँट, बाँकी हिसाब र हिसाब मिलाउने, बजेट र दोहोरिने खर्च।",
	},
	stack: ["TanStack Start", "React", "TanStack DB", "PostgreSQL", "Drizzle", "Better Auth"],
	featured: true,
	cover: { motif: "grid", glyph: "K" },
	appSlug: "kharcha", // @apps
	links: [],
	// kharcha:start
	source: sourceOf(
		"src/features/kharcha",
		"docs/guides/kharcha.md",
		"docs/decisions/08-kharcha.md#0277-kharcha-is-a-layer-of-its-own-and-people-not-users-are-who-money-is-owed-to",
	),
	// kharcha:end
	metrics: [
		{ value: 26.9, format: "ms", label: { en: "Spend over 10,000 expenses", ne: "१०,००० खर्चमाथि खर्च-सूची" } },
		{ value: 97, format: "number", label: { en: "Lighthouse on a phone, Home", ne: "फोनमा लाइटहाउस, गृह" } },
		{
			value: 12,
			format: "ms",
			label: { en: "A group's balances over 10,000 expenses", ne: "१०,००० खर्चमा समूहको बाँकी हिसाब" },
		},
	],
	body: [
		{
			kind: "chapter",
			title: { en: "What it is", ne: "यो के हो" },
			body: [
				{
					en: "You add what you spent, alone or with others, and say how it splits: equally, by shares, by amounts or by percentages. Kharcha keeps each friend's and each group's balance, suggests how to settle up, and keeps budgets and recurring expenses.",
					ne: "तपाईं एक्लै वा अरूसँग गरेको खर्च थप्नुहुन्छ र कसरी बाँड्ने भन्नुहुन्छ: बराबर, भागअनुसार, रकमअनुसार वा प्रतिशतअनुसार। खर्चले हरेक साथी र समूहको बाँकी हिसाब राख्छ, हिसाब मिलाउने तरिका सुझाउँछ, र बजेट तथा दोहोरिने खर्च राख्छ।",
				},
			],
		},
		{
			kind: "chapter",
			title: { en: "How it is built", ne: "कसरी बनाइएको छ" },
			body: [
				{
					en: "Money is kept in whole minor units of its own currency, never in floats. Every write of an expense or a payment updates the ledger in the same transaction, and the page shows the new balances at once, worked out in the browser by the same money code the server runs.",
					ne: "पैसा आफ्नै मुद्राको पूर्ण सानो एकाइमा राखिन्छ, दशमलव सङ्ख्यामा कहिल्यै होइन। खर्च वा भुक्तानीको हरेक लेखनले त्यही ट्रान्ज्याक्सनमा खाता अद्यावधिक गर्छ, र पेजले नयाँ हिसाब तुरुन्तै देखाउँछ, सर्भरले चलाउने उही पैसाको कोडले ब्राउजरमै निकालेर।",
				},
			],
		},
		{
			kind: "chapter",
			title: { en: "The thread", ne: "थ्रेड" },
			body: [
				{
					en: "A group or a friend is a thread: expenses, payments and comments in one stream that runs down to its composer. On a wide screen the list of threads sits beside it, and from 1,280 pixels the open expense takes a third column.",
					ne: "समूह वा साथी एउटा थ्रेड हो: खर्च, भुक्तानी र टिप्पणी एउटै प्रवाहमा, जुन तल लेख्ने ठाउँसम्म पुग्छ। फराकिलो स्क्रिनमा थ्रेडहरूको सूची छेउमै बस्छ, र १,२८० पिक्सेलदेखि खोलिएको खर्च तेस्रो स्तम्भमा देखिन्छ।",
				},
			],
		},
		{
			kind: "chapter",
			title: { en: "Splits that add up", ne: "जोड्दा मिल्ने बाँडफाँट" },
			body: [
				{
					en: "A split by amounts or by percentages rarely comes out even as it is typed. The split step shows what is left over, and Give it to, or = in a person's field, hands the rest to that person, so the shares always add up to the total.",
					ne: "रकम वा प्रतिशतअनुसारको बाँडफाँट टाइप गर्दा विरलै ठ्याक्कै मिल्छ। बाँडफाँटको चरणले बाँकी रकम देखाउँछ, र कसैलाई दिने बटन वा कसैको फिल्डमा = ले बाँकी त्यही व्यक्तिलाई दिन्छ, त्यसैले भागहरू सधैँ कुल रकमसँग मिल्छन्।",
				},
			],
		},
		{
			kind: "code",
			language: "ts",
			caption: {
				en: "A typed amount becomes whole minor units once, at the edge; sums never leave them.",
				ne: "टाइप गरिएको रकम किनारमै एक पटक पूर्ण सानो एकाइमा बदलिन्छ; जोड कहिल्यै त्यसबाट बाहिर जाँदैन।",
			},
			code: "export const toMinor = (amount: number, code: string): number => Math.round(amount * minorUnits(code));\n\n/** Minor units as major units, for showing and for a form's field. Never add these up: sums stay in minor units. */\nexport const toMajor = (amountMinor: number, code: string): number => amountMinor / minorUnits(code);",
		},
		{
			kind: "screens",
			shots: [
				{ screen: "kharcha-thread", caption: { en: "A group's thread", ne: "समूहको थ्रेड" } },
				{ screen: "kharcha-expense", caption: { en: "An expense", ne: "एउटा खर्च" } },
				{ screen: "kharcha-spend", caption: { en: "Spend", ne: "खर्च-सूची" } },
			],
		},
	],
} satisfies ProjectRecord;
