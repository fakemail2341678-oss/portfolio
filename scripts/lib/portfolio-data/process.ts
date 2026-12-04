import type { ProcessStepRecord } from "./types.ts";

/** How the owner works, step by step (decision 0340): the way the products on this site were built. */
export const processSteps: ProcessStepRecord[] = [
	{
		id: "understand",
		title: { en: "Understand the problem", ne: "समस्या बुझ्ने" },
		body: {
			en: "Who uses it, what they need to get done and what must never go wrong. I write the jobs down before any screen.",
			ne: "यो कसले चलाउँछ, उनीहरूले के काम सक्नुपर्छ र के कहिल्यै बिग्रनु हुँदैन। कुनै स्क्रिन बनाउनुअघि म ती कामहरू लेख्छु।",
		},
		outputs: [
			{ en: "The jobs to be done", ne: "गर्नुपर्ने कामहरू" },
			{ en: "Rules that must hold", ne: "सधैँ लागू हुनुपर्ने नियम" },
		],
	},
	{
		id: "model",
		title: { en: "Shape the data and the API", ne: "डाटा र API को आकार दिने" },
		body: {
			en: "The tables, the constraints the database keeps, and typed contracts between the server and the browser, so both sides agree before either is built.",
			ne: "टेबलहरू, डाटाबेसले राख्ने बन्देज, अनि सर्भर र ब्राउजरबीच टाइप गरिएका सम्झौता, ताकि कुनै पनि पक्ष बन्नुअघि दुवै सहमत होऊन्।",
		},
		outputs: [
			{ en: "A schema and its migration", ne: "स्किमा र त्यसको माइग्रेसन" },
			{ en: "Validated inputs", ne: "प्रमाणित इनपुट" },
		],
	},
	{
		id: "build",
		title: { en: "Build end to end", ne: "सुरुदेखि अन्त्यसम्म बनाउने" },
		body: {
			en: "One feature at a time, from its service to its screen, rendered on the server and tested on each layer, in both languages.",
			ne: "एक पटकमा एउटा फिचर, त्यसको सेवादेखि स्क्रिनसम्म, सर्भरमै रेन्डर गरिएको र हरेक तहमा परीक्षण गरिएको, दुवै भाषामा।",
		},
		outputs: [
			{ en: "A working feature", ne: "चल्ने फिचर" },
			{ en: "Its tests", ne: "त्यसका परीक्षण" },
		],
	},
	{
		id: "ship",
		title: { en: "Ship and look after it", ne: "सार्वजनिक गर्ने र हेरचाह गर्ने" },
		body: {
			en: "Every check green before it goes out, a Docker image on the server, and the logs and errors watched afterwards, so a fix stays fixed.",
			ne: "बाहिर जानुअघि हरेक जाँच हरियो, सर्भरमा Docker इमेज, अनि त्यसपछि लग र त्रुटिमाथि नजर, ताकि एक पटक सच्चिएको कुरा सच्चिइरहोस्।",
		},
		outputs: [
			{ en: "A release", ne: "एउटा रिलिज" },
			{ en: "Monitoring", ne: "निगरानी" },
		],
	},
];
