import { sourceOf } from "../source.ts"; // @apps
import type { ProjectRecord } from "../types.ts";

/** Links, the link shortener at /apps (decision 0191). */
export const links = {
	slug: "links",
	title: "Links",
	client: { en: "Own product", ne: "आफ्नै प्रोडक्ट" },
	year: 2026,
	disciplines: ["frontend", "backend"],
	role: { en: "Design and engineering", ne: "डिजाइन र इन्जिनियरिङ" },
	duration: { en: "Built in 2026", ne: "२०२६ मा बनेको" },
	summary: {
		en: "A link shortener: short links that redirect from the edge of the server, thirty days of statistics and a QR code for each.",
		ne: "लिङ्क छोट्याउने एप: सर्भरको किनारैबाट रिडाइरेक्ट हुने छोटा लिङ्क, हरेकको तीस दिनको तथ्याङ्क र QR कोड।",
	},
	stack: ["TanStack Start", "React", "TanStack DB", "PostgreSQL", "Drizzle"],
	featured: false,
	cover: { motif: "signal", glyph: "L" },
	appSlug: "links", // @apps
	links: [],
	// apps:start
	source: sourceOf(
		"src/features/apps/links",
		"docs/guides/apps.md",
		"docs/decisions/04-portfolio-and-apps.md#0191-links-a-redirect-route-with-request-middleware-clicks-without-ips-moderation",
	),
	// apps:end
	metrics: [
		{ value: 30, format: "number", label: { en: "Days of statistics a link", ne: "एउटा लिङ्कको तथ्याङ्कका दिन" } },
		{ value: 200, format: "number", label: { en: "Links a person can keep", ne: "एक जनाले राख्न सक्ने लिङ्क" } },
	],
	body: [
		{
			kind: "chapter",
			title: { en: "What it is", ne: "यो के हो" },
			body: [
				{
					en: "You paste a long address and get a short one that redirects to it. Each link counts its visits by day, with the top referrers, countries and devices, and has a QR code as SVG or PNG. A link can be paused or set to expire.",
					ne: "तपाईं लामो ठेगाना टाँस्नुहुन्छ र त्यसतर्फ रिडाइरेक्ट गर्ने छोटो ठेगाना पाउनुहुन्छ। हरेक लिङ्कले दिनअनुसार भ्रमण गन्छ, मुख्य रेफरर, देश र उपकरणसहित, र SVG वा PNG मा QR कोड दिन्छ। लिङ्कलाई रोक्न वा समय सकिने बनाउन सकिन्छ।",
				},
			],
		},
		{
			kind: "chapter",
			title: { en: "A redirect before the page", ne: "पेजअघि नै रिडाइरेक्ट" },
			body: [
				{
					en: "A short link is answered by request middleware, before any page renders: it finds the link, counts the visit and returns its redirect, or falls through to the 404. Only an account's active link redirects, never a guest's, and a link an admin blocked stays off whatever its owner does.",
					ne: "छोटो लिङ्कको जवाफ कुनै पेज रेन्डर हुनुअघि नै रिक्वेस्ट मिडलवेयरले दिन्छ: यसले लिङ्क भेट्छ, भ्रमण गन्छ र रिडाइरेक्ट फर्काउँछ, नभए ४०४ मा जान्छ। खाताको सक्रिय लिङ्क मात्र रिडाइरेक्ट हुन्छ, अतिथिको कहिल्यै हुँदैन, र एडमिनले रोकेको लिङ्क मालिकले जे गरे पनि बन्द रहन्छ।",
				},
			],
		},
		{
			kind: "chapter",
			title: { en: "Statistics and a QR code", ne: "तथ्याङ्क र QR कोड" },
			body: [
				{
					en: "Each link keeps thirty days of visits counted in Nepal's time, with its top referrers, countries and devices, and its QR code downloads as SVG or PNG.",
					ne: "हरेक लिङ्कले नेपालको समयमा गनिएका तीस दिनका भ्रमण, मुख्य रेफरर, देश र उपकरणसहित राख्छ, र त्यसको QR कोड SVG वा PNG मा डाउनलोड हुन्छ।",
				},
			],
		},
		{
			kind: "chapter",
			title: { en: "Short names that stay put", ne: "नबदलिने छोटा नाम" },
			body: [
				{
					en: "Short names are unique across everyone and never change once made. An admin can block or delete a link, and both are audited; a blocked link can't be deleted by its owner, which would free its name for a new, unblocked link.",
					ne: "छोटा नाम सबैमाझ अद्वितीय हुन्छन् र एक पटक बनेपछि कहिल्यै बदलिँदैनन्। एडमिनले लिङ्क रोक्न वा मेटाउन सक्छ, र दुवैको अडिट हुन्छ; रोकिएको लिङ्क मालिकले मेटाउन सक्दैन, किनभने त्यसले त्यो नाम नयाँ, नरोकिएको लिङ्कका लागि खाली गरिदिन्थ्यो।",
				},
			],
		},
		{
			kind: "screens",
			shots: [{ screen: "links-list", caption: { en: "The links", ne: "लिङ्कहरू" } }],
		},
	],
} satisfies ProjectRecord;
