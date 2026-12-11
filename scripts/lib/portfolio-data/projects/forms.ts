import { sourceOf } from "../source.ts"; // @apps
import type { ProjectRecord } from "../types.ts";

/** Forms, the form builder at /apps (decision 0195). */
export const forms = {
	slug: "forms",
	title: "Forms",
	client: { en: "Own product", ne: "आफ्नै प्रोडक्ट" },
	year: 2026,
	disciplines: ["frontend", "backend"],
	role: { en: "Design and engineering", ne: "डिजाइन र इन्जिनियरिङ" },
	duration: { en: "Built in 2026", ne: "२०२६ मा बनेको" },
	summary: {
		en: "A form builder: questions dragged into place, a public page to answer them, and the results summarised per question or as CSV.",
		ne: "फारम बनाउने एप: तानेर मिलाइने प्रश्न, जवाफ दिने सार्वजनिक पेज, र प्रश्नअनुसार वा CSV मा सारांशित नतिजा।",
	},
	stack: ["TanStack Start", "React", "TanStack Form", "Zod", "PostgreSQL", "Drizzle"],
	featured: false,
	cover: { motif: "orbit", glyph: "F" },
	appSlug: "forms", // @apps
	links: [],
	// apps:start
	source: sourceOf(
		"src/features/apps/forms",
		"docs/guides/apps.md",
		"docs/decisions/04-portfolio-and-apps.md#0195-forms-field-definitions-as-data-one-schema-for-both-sides-a-public-page-outside-the-sections",
	),
	// apps:end
	metrics: [
		{ value: 9, format: "number", label: { en: "Kinds of question", ne: "प्रश्नका प्रकार" } },
		{ value: 1000, format: "number", label: { en: "Responses a form takes", ne: "एउटा फारमले लिने जवाफ" } },
	],
	body: [
		{
			kind: "chapter",
			title: { en: "What it is", ne: "यो के हो" },
			body: [
				{
					en: "You build a form from nine kinds of question, by dragging them in or with the keyboard, publish it at its own address, and read the answers: a summary per question, every response in a table, and all of them as CSV.",
					ne: "तपाईं नौ प्रकारका प्रश्नबाट, तानेर वा किबोर्डले, फारम बनाउनुहुन्छ, त्यसलाई आफ्नै ठेगानामा प्रकाशित गर्नुहुन्छ, र जवाफ पढ्नुहुन्छ: हरेक प्रश्नको सारांश, तालिकामा हरेक जवाफ, र सबै CSV मा।",
				},
			],
		},
		{
			kind: "chapter",
			title: { en: "A form is data", ne: "फारम भनेको डाटा हो" },
			body: [
				{
					en: "A form's questions are a typed list, and the same list becomes the Zod schema an answer must pass, in the browser and again on the server. Answers are keyed by question ids made in the browser, so renaming a question keeps its answers.",
					ne: "फारमका प्रश्नहरू टाइप गरिएको सूची हुन्, र त्यही सूची जवाफले पार गर्नुपर्ने Zod स्किमा बन्छ, ब्राउजरमा र फेरि सर्भरमा। जवाफहरू ब्राउजरमै बनेका प्रश्न-id अनुसार राखिन्छन्, त्यसैले प्रश्नको नाम बदल्दा पनि जवाफ रहिरहन्छन्।",
				},
			],
		},
		{
			kind: "chapter",
			title: { en: "The builder", ne: "फारम बनाउने ठाउँ" },
			body: [
				{
					en: "The palette and the questions share one drag-and-drop space, every kind of question also has an add button, and questions move with Alt and the arrow keys. A save is checked as a whole and sent against the version that was loaded, so two tabs can't overwrite each other.",
					ne: "प्यालेट र प्रश्नहरूले एउटै तानेर राख्ने ठाउँ बाँड्छन्, हरेक प्रकारको प्रश्नको थप्ने बटन पनि हुन्छ, र प्रश्नहरू Alt र एरो किले सर्छन्। सेभलाई पूरै जाँचिन्छ र लोड भएको संस्करणविरुद्ध पठाइन्छ, त्यसैले दुई ट्याबले एकअर्कालाई मेटाउन सक्दैनन्।",
				},
			],
		},
		{
			kind: "chapter",
			title: { en: "The public page", ne: "सार्वजनिक पेज" },
			body: [
				{
					en: "A published form has its own address outside the app, never indexed. Answers pass a honeypot and Turnstile, five an hour per sender and form, and the form's own schema; a form takes a thousand responses.",
					ne: "प्रकाशित फारमको एपबाहिर आफ्नै ठेगाना हुन्छ, जुन कहिल्यै इन्डेक्स हुँदैन। जवाफहरूले हनिपट र टर्नस्टाइल, एक प्रेषक र फारमका लागि घण्टामा पाँच, र फारमको आफ्नै स्किमा पार गर्नुपर्छ; एउटा फारमले एक हजार जवाफ लिन्छ।",
				},
			],
		},
		{
			kind: "screens",
			shots: [{ screen: "forms-builder", caption: { en: "The builder", ne: "फारम बनाउने ठाउँ" } }],
		},
	],
} satisfies ProjectRecord;
