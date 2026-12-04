import type { CapabilityRecord } from "./types.ts";

/** Areas of practice for the skills section, from the owner's résumé (decision 0340). */
export const capabilities: CapabilityRecord[] = [
	{
		id: "frontend",
		title: { en: "Frontend", ne: "फ्रन्टएन्ड" },
		summary: {
			en: "Responsive, accessible interfaces that render on the server and respond at once: routing, data fetching, forms and design systems.",
			ne: "सर्भरमै रेन्डर हुने र तुरुन्तै प्रतिक्रिया दिने रेस्पोन्सिभ, सबैले चलाउन सक्ने इन्टरफेस: राउटिङ, डाटा ल्याउने काम, फारम र डिजाइन सिस्टम।",
		},
		skills: [
			"React",
			"Next.js",
			"TanStack Start",
			"TanStack Router",
			"TanStack Query",
			"React Hook Form",
			"Tailwind CSS",
			"HTML5",
			"CSS3",
			"Responsive design",
		],
	},
	{
		id: "backend",
		title: { en: "Backend and APIs", ne: "ब्याकएन्ड र API" },
		summary: {
			en: "REST APIs and server-side features with validated inputs, authentication and permissions checked on the server, and services that are easy to test.",
			ne: "प्रमाणित इनपुट, सर्भरमै जाँचिने प्रमाणीकरण र अनुमति, अनि परीक्षण गर्न सजिलो सेवासहितका REST API र सर्भर-साइड फिचर।",
		},
		skills: ["Node.js", "NestJS", "Express.js", "REST APIs", "TypeScript", "Better Auth", "Zod", "API integration"],
	},
	{
		id: "data-delivery",
		title: { en: "Data and delivery", ne: "डाटा र डेलिभरी" },
		summary: {
			en: "Database design and migrations, and shipping it all: containers, a self-hosted platform and a history kept in Git.",
			ne: "डाटाबेस डिजाइन र माइग्रेसन, अनि सबैलाई सार्वजनिक गर्ने काम: कन्टेनर, आफैँ होस्ट गरिएको प्लेटफर्म र Git मा राखिएको इतिहास।",
		},
		skills: [
			"PostgreSQL",
			"MySQL",
			"MongoDB",
			"Drizzle ORM",
			"Prisma",
			"Database design",
			"Docker",
			"Coolify",
			"Git",
			"GitHub",
		],
	},
];
