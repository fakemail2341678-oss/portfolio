import { sourceOf } from "../source.ts"; // @marquee
import type { ProjectRecord } from "../types.ts";

/** Marquee (Part 6): the numbers are decision 0245's, measured on a heavy library seed. Its servers are a placeholder (0228). */
export const marquee = {
	slug: "marquee",
	title: "Marquee",
	client: { en: "Own product", ne: "आफ्नै प्रोडक्ट" },
	year: 2026,
	disciplines: ["product", "frontend", "backend"],
	role: { en: "Design and engineering", ne: "डिजाइन र इन्जिनियरिङ" },
	duration: { en: "Built in 2026", ne: "२०२६ मा बनेको" },
	summary: {
		en: "A film and series catalogue on TMDB: rails, search, a library, profiles and watch parties. Its servers are a placeholder: it plays no video.",
		ne: "TMDB मा फिल्म र सिरिजको सूची: र्‍याल, खोज, लाइब्रेरी, प्रोफाइल र सँगै हेर्ने पार्टी। यसका सर्भर राख्न बाँकी छन्: यसले भिडियो चलाउँदैन।",
	},
	stack: ["TanStack Start", "React", "TMDB API", "PostgreSQL", "Drizzle", "Better Auth"],
	featured: true,
	cover: { motif: "waves", glyph: "M" },
	appSlug: "marquee", // @apps
	links: [],
	// marquee:start
	source: sourceOf(
		"src/features/marquee",
		"docs/guides/marquee.md",
		"docs/decisions/06-marquee.md#0228-parda-is-a-layer-its-playback-starts-as-a-placeholder",
	),
	// marquee:end
	metrics: [
		{
			value: 5.4,
			format: "ms",
			label: { en: "Page 20 of a 1,000-title list", ne: "१,००० शीर्षकको सूचीको २०औँ पेज" },
		},
		{
			value: 47_680,
			format: "compact",
			label: { en: "Progress rows in the library's load test", ne: "लाइब्रेरीको लोड टेस्टका प्रगति पङ्क्ति" },
		},
	],
	body: [
		{
			kind: "chapter",
			title: { en: "What it is", ne: "यो के हो" },
			body: [
				{
					en: "Marquee is the browsing side of a streaming service: a home of rails, hubs, search, a page for each title and person, My list, Continue watching and History per profile, and watch parties. Its video servers are a placeholder, so it plays nothing until a provider is connected.",
					ne: "मार्की स्ट्रिमिङ सेवाको ब्राउज गर्ने भाग हो: र्‍यालको गृह, हब, खोज, हरेक शीर्षक र व्यक्तिको पेज, प्रोफाइलअनुसार मेरो सूची, हेर्न जारी र इतिहास, र सँगै हेर्ने पार्टी। यसका भिडियो सर्भर राख्न बाँकी छन्, त्यसैले प्रदायक नजोडिएसम्म यसले केही चलाउँदैन।",
				},
			],
		},
		{
			kind: "chapter",
			title: { en: "How it is built", ne: "कसरी बनाइएको छ" },
			body: [
				{
					en: "Every read of the catalogue goes through one service, where takedowns, the kids' rating cap and the cache apply. TMDB leaves some Nepali titles untranslated, so the Nepali pages fill them in from English. The rails of the home and the hubs arrive in the server's HTML.",
					ne: "सूचीको हरेक पठन एउटै सेवाबाट जान्छ, जहाँ हटाइएका शीर्षक, बालबालिकाको उमेर सीमा र क्यास लागू हुन्छ। TMDB ले केही नेपाली शीर्षक अनुवाद नगरी छोड्छ, त्यसैले नेपाली पेजले तिनलाई अङ्ग्रेजीबाट भर्छ। गृह र हबका र्‍यालहरू सर्भरकै HTML मा आउँछन्।",
				},
			],
		},
		{
			kind: "chapter",
			title: { en: "Profiles", ne: "प्रोफाइल" },
			body: [
				{
					en: "An account holds up to five profiles, each with its own list, progress and history. A kids' profile sees only titles within its rating cap. A PIN locks a profile, and the cookie that opens it is signed, so a guessed id opens nothing.",
					ne: "एउटा खातामा बढीमा पाँचवटा प्रोफाइल हुन्छन्, हरेकको आफ्नै सूची, प्रगति र इतिहास। बालबालिकाको प्रोफाइलले आफ्नो उमेर सीमाभित्रका शीर्षक मात्र देख्छ। PIN ले प्रोफाइलमा ताल्चा लगाउँछ, र त्यसलाई खोल्ने कुकी हस्ताक्षर गरिएको हुन्छ, त्यसैले अनुमान गरिएको आईडीले केही खोल्दैन।",
				},
			],
		},
		{
			kind: "chapter",
			title: { en: "Watching together", ne: "सँगै हेर्ने" },
			body: [
				{
					en: "A watch party keeps everyone in one room at the same moment. Its seek bar is paced, so a drag sends a few messages, not hundreds. Progress is saved at a steady pace while a title plays, and at once on a pause, at the end and on leaving.",
					ne: "सँगै हेर्ने पार्टीले सबैलाई एउटै कोठामा, एउटै क्षणमा राख्छ। यसको सिक बारको गति नियन्त्रित छ, त्यसैले तान्दा सयौँ होइन, केही सन्देश मात्र जान्छन्। शीर्षक चलिरहँदा प्रगति नियमित अन्तरालमा, र रोक्दा, सकिँदा र छोड्दा तुरुन्तै सुरक्षित हुन्छ।",
				},
			],
		},
		{
			kind: "screens",
			shots: [
				{ screen: "marquee-home", caption: { en: "The home, with stand-in artwork", ne: "गृह, नमुना चित्रसहित" } },
				{
					screen: "marquee-title",
					caption: { en: "A title's page, with stand-in artwork", ne: "शीर्षकको पेज, नमुना चित्रसहित" },
				},
				{ screen: "marquee-search", caption: { en: "Search, with stand-in artwork", ne: "खोज, नमुना चित्रसहित" } },
			],
		},
	],
} satisfies ProjectRecord;
