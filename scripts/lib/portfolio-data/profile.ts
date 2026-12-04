import type { ProfileRecord } from "./types.ts";

/**
 * The owner's profile (decision 0340): only what the owner gave (their résumé, December 2026)
 * or the repository shows. What is missing is a marked placeholder ("[… to come]", the
 * example.com links) or empty, and its section hides. Edit it in the admin, or here and reseed.
 */
export const profile = {
	name: { en: "Amrit Kuikel", ne: "अमृत कुइकेल" },
	initials: "AK",
	role: { en: "Full-stack web developer", ne: "फुल-स्ट्याक वेब डेभलपर" },
	location: { en: "Patan Dhoka, Lalitpur", ne: "पाटन ढोका, ललितपुर" },
	timezone: "Asia/Kathmandu",
	email: "amritkuikel5689@gmail.com",
	// No note: the hero shows availability only once the owner writes one.
	availability: { status: "open", note: { en: "", ne: "" } },
	headline: [
		{ en: "Web apps, built end to end:", ne: "सुरुदेखि अन्त्यसम्म बनेका वेब एप:" },
		{ en: "typed, tested and fast.", ne: "टाइप गरिएका, परीक्षित र छिटो।" },
	],
	intro: {
		en: "I'm Amrit, a full-stack developer in the Kathmandu Valley. I build web applications with React, TanStack, Next.js and NestJS, from the interface to the database, and I keep them clean and easy to change.",
		ne: "म अमृत, काठमाडौँ उपत्यकाको फुल-स्ट्याक डेभलपर। म React, TanStack, Next.js र NestJS मा इन्टरफेसदेखि डाटाबेससम्म वेब एप्लिकेसन बनाउँछु, र तिनलाई सफा तथा बदल्न सजिलो राख्छु।",
	},
	manifesto: {
		en: "Clean, maintainable code. Problems solved so they stay solved. Interfaces that respond at once and work on any screen. And always learning the next thing.",
		ne: "सफा र सम्हाल्न सजिलो कोड। एक पटक सुल्झाएपछि सुल्झिइरहने समस्या। तुरुन्तै प्रतिक्रिया दिने र जुनसुकै स्क्रिनमा चल्ने इन्टरफेस। अनि सधैँ अर्को नयाँ कुरा सिक्ने बानी।",
	},
	bio: [
		{
			en: "I'm a full-stack software developer with hands-on experience building scalable, responsive and user-friendly web applications with React, TanStack, Next.js and NestJS. I build modern frontends, design REST APIs, write backend services and integrate databases, all in TypeScript, and I like delivering a feature end to end, through the whole software development lifecycle.",
			ne: "म React, TanStack, Next.js र NestJS प्रयोग गरेर स्केल हुने, रेस्पोन्सिभ र प्रयोगकर्तामैत्री वेब एप्लिकेसन बनाउने व्यावहारिक अनुभव भएको फुल-स्ट्याक सफ्टवेयर डेभलपर हुँ। म आधुनिक फ्रन्टएन्ड बनाउँछु, REST API डिजाइन गर्छु, ब्याकएन्ड सेवा लेख्छु र डाटाबेस जोड्छु, सबै TypeScript मा, र सफ्टवेयर विकासको पूरै चक्रभरि कुनै फिचर सुरुदेखि अन्त्यसम्म पुर्‍याउन मलाई मन पर्छ।",
		},
		{
			en: "Since August 2024 I have worked as a full-stack software developer at Future Codes Nepal: responsive, scalable frontends with React, TanStack Start and TanStack Router, and backend services, REST APIs and server-side features with NestJS and Node.js. Before that, a six-month internship at Saptacode Technologies took me through Node.js and Next.js, from the frontend to API development.",
			ne: "अगस्ट २०२४ देखि म फ्युचर कोड्स नेपालमा फुल-स्ट्याक सफ्टवेयर डेभलपरका रूपमा काम गर्दैछु: React, TanStack Start र TanStack Router मा रेस्पोन्सिभ र स्केल हुने फ्रन्टएन्ड, अनि NestJS र Node.js मा ब्याकएन्ड सेवा, REST API र सर्भर-साइड फिचर। त्यसअघि सप्तकोड टेक्नोलोजिजमा छ महिनाको इन्टर्नसिपले मलाई Node.js र Next.js मा फ्रन्टएन्डदेखि API विकाससम्म डोर्‍यायो।",
		},
		{
			en: "I studied Computer Science and Information Technology (BSc. CSIT) at Tribhuvan University from 2019 to 2023: software development, programming, databases and web technologies. The products on this site, Taskline, Kharcha, Chaal and Marquee, and the four small apps beside them, are my own, each built from its database to its last screen, in English and Nepali.",
			ne: "मैले सन् २०१९ देखि २०२३ सम्म त्रिभुवन विश्वविद्यालयमा कम्प्युटर विज्ञान र सूचना प्रविधि (BSc. CSIT) पढेँ: सफ्टवेयर विकास, प्रोग्रामिङ, डाटाबेस र वेब प्रविधि। यस साइटका प्रोडक्टहरू, टास्कलाइन, खर्च, चाल र मार्की, र तिनका छेउका चार साना एप मेरै हुन्, हरेक डाटाबेसदेखि अन्तिम स्क्रिनसम्म, अङ्ग्रेजी र नेपालीमा बनेका।",
		},
	],
	principles: [
		{
			title: { en: "Clean, maintainable code", ne: "सफा र सम्हाल्न सजिलो कोड" },
			body: {
				en: "One way to do each thing, names that say what they hold, and tests beside the code, so the next change is as easy as the first.",
				ne: "हरेक कामको एउटै तरिका, आफूले के राख्छ भनेर बताउने नाम, र कोडकै छेउमा परीक्षण, ताकि अर्को परिवर्तन पहिलोजत्तिकै सजिलो होस्।",
			},
		},
		{
			title: { en: "End to end", ne: "सुरुदेखि अन्त्यसम्म" },
			body: {
				en: "A feature is done when its table, its API, its screen and its test are: I build the whole of it rather than a layer of it.",
				ne: "कुनै फिचर तब मात्र सकिन्छ जब त्यसको टेबल, API, स्क्रिन र परीक्षण सकिन्छन्: म त्यसको एउटा तह होइन, पूरै भाग बनाउँछु।",
			},
		},
		{
			title: { en: "Keep learning", ne: "सिकिरहने" },
			body: {
				en: "New tools are worth their docs: I read them first, try them on something real, and keep what makes the code simpler.",
				ne: "नयाँ औजारको डकुमेन्ट पढ्नु लायक हुन्छ: म पहिले पढ्छु, कुनै वास्तविक काममा चलाएर हेर्छु, र कोडलाई सरल बनाउने कुरा राख्छु।",
			},
		},
	],
	impact: [
		{ value: 4, format: "number", label: { en: "Products built end to end", ne: "सुरुदेखि अन्त्यसम्म बनेका प्रोडक्ट" } },
		{ value: 4, format: "number", label: { en: "Small apps beside them", ne: "तिनका छेउका साना एप" } },
		{ value: 2, format: "plus", label: { en: "Years building for the web", ne: "वेबका लागि बनाउँदै बितेका वर्ष" } },
		{ value: 2, format: "number", label: { en: "Languages on every page", ne: "हरेक पेजका भाषा" } },
	],
	// The owner hasn't given these addresses yet: the admin's profile form takes them.
	socials: [
		{ network: "GitHub", handle: "[to come]", href: "https://example.com/github" },
		{ network: "LinkedIn", handle: "[to come]", href: "https://example.com/linkedin" },
	],
	/** What the owner works with (their résumé) and what this site is built with (package.json). */
	toolbox: [
		"TypeScript",
		"JavaScript",
		"React",
		"Next.js",
		"TanStack Start",
		"TanStack Router",
		"TanStack Query",
		"TanStack DB",
		"Node.js",
		"NestJS",
		"Express.js",
		"REST APIs",
		"PostgreSQL",
		"MySQL",
		"MongoDB",
		"Drizzle",
		"Prisma",
		"Better Auth",
		"Zod",
		"React Hook Form",
		"Tailwind",
		"HTML5",
		"CSS3",
		"Vite",
		"Vitest",
		"Playwright",
		"Storybook",
		"Docker",
		"Coolify",
		"Git",
	],
	since: 2026,
	updated: 2026,
} satisfies ProfileRecord;
