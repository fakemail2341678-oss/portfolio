import type { PostRecord } from "../types.ts";

/** How Kharcha keeps money exact (decision 0278). */
export const moneyInMinorUnits = {
	slug: "money-in-whole-minor-units",
	title: { en: "Money in whole minor units", ne: "पैसा पूर्ण सानो एकाइमा" },
	excerpt: {
		en: "Why Kharcha never adds two floats, and the one place a typed amount becomes an integer.",
		ne: "खर्चले किन कहिल्यै दुई दशमलव सङ्ख्या जोड्दैन, र टाइप गरिएको रकम पूर्णाङ्कमा बदलिने एउटै ठाउँ।",
	},
	publishedAt: "2026-10-18",
	tags: ["kharcha", "typescript", "postgres"],
	body: [
		{
			kind: "paragraph",
			text: {
				en: "Splitting a bill sounds like arithmetic, and it is, until 0.1 + 0.2 comes out as 0.30000000000000004. In an app where three friends split a hotel and settle up weeks later, a cent that appears from nowhere is a bug someone will notice.",
				ne: "बिल बाँड्नु हिसाबजस्तो सुनिन्छ, र हो पनि, जबसम्म ०.१ + ०.२ को जोड ०.३०००००००००००००००४ आउँदैन। तीन साथीले होटल बाँडेर हप्तौँपछि हिसाब मिलाउने एपमा, कतैबाट आएको एक पैसा कसैले न कसैले भेट्ने बग हो।",
			},
		},
		{ kind: "heading", text: { en: "One conversion, at the edge", ne: "किनारमा एउटै रूपान्तरण" } },
		{
			kind: "paragraph",
			text: {
				en: "Kharcha keeps every amount as an integer of its currency's minor unit: paisa for rupees, cents for dollars. A typed amount is converted once, where it enters, and everything after that, shares, balances, the ledger, adds integers.",
				ne: "खर्चले हरेक रकमलाई त्यसको मुद्राको सानो एकाइको पूर्णाङ्कमा राख्छ: रुपैयाँका लागि पैसा, डलरका लागि सेन्ट। टाइप गरिएको रकम भित्र पस्ने ठाउँमै एक पटक बदलिन्छ, र त्यसपछिका सबै, भाग, बाँकी हिसाब, खाता, पूर्णाङ्क मात्र जोड्छन्।",
			},
		},
		{
			kind: "code",
			language: "ts",
			caption: { en: "The only way in", ne: "भित्र पस्ने एउटै बाटो" },
			code: "export const toMinor = (amount: number, code: string): number => Math.round(amount * minorUnits(code));",
		},
		{ kind: "heading", text: { en: "Where the leftover cent goes", ne: "बाँकी एक पैसा कहाँ जान्छ" } },
		{
			kind: "paragraph",
			text: {
				en: "Integers don't divide evenly either: 100 split three ways is 33, 33 and 34. The split code hands the remainder out one unit at a time in a fixed order, so the shares always add up to the total, and the same expense splits the same way in the browser and on the server.",
				ne: "पूर्णाङ्क पनि सधैँ बराबर भाग लाग्दैनन्: १०० लाई तीन भाग गर्दा ३३, ३३ र ३४ हुन्छ। बाँडफाँटको कोडले बाँकीलाई तोकिएको क्रममा एक-एक एकाइ गरेर बाँड्छ, त्यसैले भागहरू सधैँ कुल रकमसँग मिल्छन्, र एउटै खर्च ब्राउजर र सर्भरमा एकै तरिकाले बाँडिन्छ।",
			},
		},
		{
			kind: "list",
			items: [
				{ en: "Store integers, show formatted text.", ne: "पूर्णाङ्क राख्ने, ढाँचामा मिलाएर देखाउने।" },
				{ en: "Convert once, where the amount is typed.", ne: "रकम टाइप हुने ठाउँमै एक पटक बदल्ने।" },
				{ en: "Give the remainder out in a fixed order.", ne: "बाँकीलाई तोकिएको क्रममा बाँड्ने।" },
			],
		},
	],
} satisfies PostRecord;
