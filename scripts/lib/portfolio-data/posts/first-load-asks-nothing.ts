import type { PostRecord } from "../types.ts";

/** Server rendering every page (CLAUDE.md "Server-render everything", decision 0306). */
export const firstLoadAsksNothing = {
	slug: "a-first-load-that-asks-for-nothing",
	title: { en: "A first load that asks for nothing", ne: "केही नमाग्ने पहिलो लोड" },
	excerpt: {
		en: "Every page on this site arrives with its data in the HTML. Here is the rule, and the test that keeps it.",
		ne: "यस साइटको हरेक पेज आफ्नो डाटा HTML मै लिएर आइपुग्छ। यहाँ त्यो नियम छ, र त्यसलाई जोगाउने परीक्षण।",
	},
	publishedAt: "2026-11-09",
	tags: ["tanstack", "react", "performance"],
	body: [
		{
			kind: "paragraph",
			text: {
				en: "A spinner on first paint usually means the page was sent empty and asked for its data afterwards. With TanStack Start the server can wait for the data instead, so the page arrives whole and the browser only has to wake it up.",
				ne: "पहिलो पेन्टमै घुमिरहने चिन्हको अर्थ प्रायः पेज खाली पठाइयो र डाटा पछि मागियो भन्ने हुन्छ। TanStack Start मा सर्भरले डाटा कुर्न सक्छ, त्यसैले पेज पूरै आइपुग्छ र ब्राउजरले त्यसलाई ब्युँझाउने मात्र काम गर्छ।",
			},
		},
		{ kind: "heading", text: { en: "The rule", ne: "नियम" } },
		{
			kind: "paragraph",
			text: {
				en: "Each route's loader awaits the same query the component reads. The server fills the cache, the cache goes out with the HTML, and the component finds its data waiting.",
				ne: "हरेक रुटको लोडरले कम्पोनेन्टले पढ्ने त्यही क्वेरी कुर्छ। सर्भरले क्यास भर्छ, क्यास HTML सँगै जान्छ, र कम्पोनेन्टले आफ्नो डाटा पर्खिरहेको भेट्छ।",
			},
		},
		{
			kind: "code",
			language: "ts",
			code: "loader: ({ context }) => ensureQuery(context.queryClient, projectQueryOptions(slug)),\n// …and in the component:\nconst { data } = useSuspenseQuery(projectQueryOptions(slug));",
		},
		{ kind: "heading", text: { en: "The test that keeps it", ne: "त्यसलाई जोगाउने परीक्षण" } },
		{
			kind: "paragraph",
			text: {
				en: "A browser test opens every page and records the server functions it calls before the network goes quiet; the list must be empty. It caught a subtle one: data marked stale at once was asked for again whenever the page woke up more than a second after the server had read it, which happened only on a slow machine.",
				ne: "ब्राउजर परीक्षणले हरेक पेज खोल्छ र नेटवर्क शान्त हुनुअघि बोलाइएका सर्भर फङ्सनहरू टिप्छ; त्यो सूची खाली हुनुपर्छ। यसले एउटा सूक्ष्म समस्या समात्यो: तुरुन्तै पुरानो मानिएको डाटा, सर्भरले पढेको एक सेकेन्डभन्दा पछि पेज ब्युँझिँदा फेरि मागिन्थ्यो, जुन ढिलो मेसिनमा मात्र हुन्थ्यो।",
			},
		},
		{
			kind: "quote",
			text: {
				en: "If it only fails on a slow machine, slow the machine down and watch it fail.",
				ne: "ढिलो मेसिनमा मात्र बिग्रिन्छ भने, मेसिनलाई ढिलो बनाउनुहोस् र बिग्रिएको हेर्नुहोस्।",
			},
		},
	],
} satisfies PostRecord;
