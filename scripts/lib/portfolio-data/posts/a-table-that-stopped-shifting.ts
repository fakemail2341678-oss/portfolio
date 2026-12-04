import type { PostRecord } from "../types.ts";

/** The permission matrix's layout shift and overflow, found on CI (December 2026). */
export const aTableThatStoppedShifting = {
	slug: "a-table-that-stopped-shifting",
	title: { en: "A table that stopped shifting", ne: "सर्न छोडेको तालिका" },
	excerpt: {
		en: "Two layout bugs in one admin table that only showed on a slow CI runner, and the two small CSS changes that fixed them.",
		ne: "एउटै एडमिन तालिकाका दुई लेआउट बग, जुन ढिलो CI रनरमा मात्र देखिन्थे, र तिनलाई सच्याउने दुई साना CSS परिवर्तन।",
	},
	publishedAt: "2026-12-04",
	tags: ["css", "testing", "accessibility"],
	body: [
		{
			kind: "paragraph",
			text: {
				en: "The admin's permission matrix, roles across and permissions down, passed every check on my laptop and failed two on CI: the page scrolled sideways on a phone, and its rows jumped while it loaded.",
				ne: "एडमिनको अनुमति तालिका, तेर्सो भूमिका र ठाडो अनुमति, मेरो ल्यापटपमा हरेक जाँच पार गर्थ्यो तर CI मा दुईवटामा फेल हुन्थ्यो: फोनमा पेज तेर्सो सर्थ्यो, र लोड हुँदा पङ्क्तिहरू उफ्रिन्थे।",
			},
		},
		{ kind: "heading", text: { en: "Reproduce first", ne: "पहिले दोहोर्‍याउने" } },
		{
			kind: "paragraph",
			text: {
				en: "Slowing the CPU down eight times in the browser reproduced both, with the same numbers CI reported. Then each had a plain cause.",
				ne: "ब्राउजरमा CPU लाई आठ गुणा ढिलो बनाउँदा दुवै दोहोरिए, CI ले देखाएकै अङ्कसहित। त्यसपछि हरेकको सीधा कारण भेटियो।",
			},
		},
		{
			kind: "list",
			items: [
				{
					en: "Each checkbox renders a hidden, absolutely positioned input on the server until it hydrates. The scroll box around the table wasn't positioned, so those inputs escaped it and widened the page.",
					ne: "हरेक चेकबक्सले हाइड्रेट नहुँदासम्म सर्भरमा लुकेको, absolute स्थानको इनपुट रेन्डर गर्छ। तालिका वरिपरिको स्क्रोल बाकस positioned थिएन, त्यसैले ती इनपुट बाहिर निस्केर पेज चौडा बनाउँथे।",
				},
				{
					en: "The HTML streams in and the browser paints the table before its last rows arrive. With an automatic layout, a later row with a longer word widened the first column, and every row above wrapped again.",
					ne: "HTML बग्दै आउँछ र ब्राउजरले अन्तिम पङ्क्ति आइपुग्नुअघि नै तालिका पेन्ट गर्छ। स्वचालित लेआउटमा, लामो शब्द भएको पछिल्लो पङ्क्तिले पहिलो स्तम्भ चौडा बनायो, र माथिका सबै पङ्क्ति फेरि बेरिए।",
				},
			],
		},
		{
			kind: "code",
			language: "tsx",
			caption: { en: "Both fixes", ne: "दुवै सुधार" },
			code: '<div className="relative overflow-x-auto rounded-md border">\n\t<table className="w-full table-fixed border-collapse text-sm">',
		},
		{
			kind: "paragraph",
			text: {
				en: "A fixed table layout takes its column widths from the header row alone, so nothing that arrives later can move them.",
				ne: "फिक्स्ड तालिका लेआउटले स्तम्भको चौडाइ हेडर पङ्क्तिबाट मात्र लिन्छ, त्यसैले पछि आइपुग्ने कुनै कुराले तिनलाई सार्न सक्दैन।",
			},
		},
	],
} satisfies PostRecord;
