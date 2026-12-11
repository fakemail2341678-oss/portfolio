import { sourceOf } from "../source.ts"; // @apps
import type { ProjectRecord } from "../types.ts";

/** Notes, the first of the small apps at /apps (decision 0190). */
export const notes = {
	slug: "notes",
	title: "Notes",
	client: { en: "Own product", ne: "आफ्नै प्रोडक्ट" },
	year: 2026,
	disciplines: ["frontend", "backend"],
	role: { en: "Design and engineering", ne: "डिजाइन र इन्जिनियरिङ" },
	duration: { en: "Built in 2026", ne: "२०२६ मा बनेको" },
	summary: {
		en: "Rich-text notes with images, pins, full-text search in English and Nepali, and a link to share a note with anyone.",
		ne: "तस्बिर, पिन, अङ्ग्रेजी र नेपालीमा पूरा पाठ खोज, र कुनै पनि व्यक्तिसँग नोट बाँड्ने लिङ्कसहितका रिच-टेक्स्ट नोट।",
	},
	stack: ["TanStack Start", "React", "TanStack DB", "PostgreSQL", "Drizzle"],
	featured: false,
	cover: { motif: "type", glyph: "N" },
	appSlug: "notes", // @apps
	links: [],
	// apps:start
	source: sourceOf(
		"src/features/apps/notes",
		"docs/guides/apps.md",
		"docs/decisions/04-portfolio-and-apps.md#0190-notes-full-text-search-with-the-simple-configuration-app-uploads-revocable-share-links",
	),
	// apps:end
	metrics: [
		{ value: 500, format: "number", label: { en: "Notes a person can keep", ne: "एक जनाले राख्न सक्ने नोट" } },
		{ value: 8, format: "number", label: { en: "Images in a note", ne: "एउटा नोटमा तस्बिर" } },
	],
	body: [
		{
			kind: "chapter",
			title: { en: "What it is", ne: "यो के हो" },
			body: [
				{
					en: "A place to write things down: notes in rich text with images, pinned to the top when they matter, found again by search, and shared with a private link when someone else should read one. Visitors try it without an account, with sample notes in their language.",
					ne: "कुरा टिप्ने ठाउँ: तस्बिरसहित रिच टेक्स्टमा नोट, महत्त्वपूर्ण भए माथि पिन गरिएका, खोजेर फेरि भेटिने, र अरू कसैले पढ्नुपर्दा निजी लिङ्कबाट बाँडिने। आगन्तुकले खाता बिना, आफ्नै भाषाका नमुना नोटसहित चलाएर हेर्न सक्छन्।",
				},
			],
		},
		{
			kind: "chapter",
			title: { en: "Search that reads Nepali", ne: "नेपाली पढ्ने खोज" },
			body: [
				{
					en: "Each note keeps a generated search vector, its title weighted above its body, in Postgres's simple configuration: no stemming, so Nepali is matched as written. A query takes quoted phrases and words to leave out, and the server returns ranked ids that the list shows from its collection in the browser.",
					ne: "हरेक नोटले स्वतः बनेको खोज भेक्टर राख्छ, जसमा शीर्षकलाई मुख्य भागभन्दा बढी तौल दिइन्छ, Postgres को simple कन्फिगरेसनमा: शब्दको मूल रूप निकालिँदैन, त्यसैले नेपाली जस्तो लेखिएको छ त्यस्तै मिलाइन्छ। खोजले उद्धरणभित्रका वाक्यांश र हटाउनुपर्ने शब्द लिन्छ, र सर्भरले क्रमबद्ध id फर्काउँछ, जुन सूचीले ब्राउजरको कलेक्सनबाट देखाउँछ।",
				},
			],
		},
		{
			kind: "chapter",
			title: { en: "Images in a note", ne: "नोटमा तस्बिर" },
			body: [
				{
					en: "A note holds up to eight images. The people who use the apps hold no upload permission of the admin's, so Notes brings its own upload transport with its own scope and limit, thirty uploads an hour.",
					ne: "एउटा नोटमा आठवटासम्म तस्बिर राखिन्छ। एप चलाउनेहरूसँग एडमिनको अपलोड अनुमति हुँदैन, त्यसैले नोट्सले आफ्नै दायरा र सीमा, घण्टामा तीस अपलोड, भएको आफ्नै अपलोड बाटो ल्याउँछ।",
				},
			],
		},
		{
			kind: "chapter",
			title: { en: "Sharing a note", ne: "नोट बाँड्ने" },
			body: [
				{
					en: "An account can share a note through a random token; clearing the token revokes it. The shared page is public but never indexed, said both in its head and in the response's headers.",
					ne: "खाताले कुनै नोट अनियमित टोकनबाट बाँड्न सक्छ; टोकन हटाउँदा बाँडफाँट रद्द हुन्छ। बाँडिएको पेज सार्वजनिक हुन्छ तर कहिल्यै इन्डेक्स हुँदैन, यो कुरा त्यसको हेड र जवाफका हेडर दुवैमा भनिन्छ।",
				},
			],
		},
		{
			kind: "screens",
			shots: [{ screen: "notes-list", caption: { en: "The notes", ne: "नोटहरू" } }],
		},
	],
} satisfies ProjectRecord;
