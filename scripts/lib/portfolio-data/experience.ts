import type { ExperienceRecord } from "./types.ts";

/**
 * The owner's jobs for the about page's timeline, from their résumé (decision 0340). The résumé gives
 * no dates for the internship: six months, before the current job, so it is set to the six months
 * before August 2024. Correct it in the admin (/admin/portfolio/experience) if that is wrong.
 */
export const experience: ExperienceRecord[] = [
	{
		id: "future-codes-nepal",
		company: "Future Codes Nepal",
		role: { en: "Software Developer (Full Stack)", ne: "सफ्टवेयर डेभलपर (फुल स्ट्याक)" },
		start: "2024-08",
		end: null,
		location: { en: "Nepal", ne: "नेपाल" },
		summary: {
			en: "Developing and maintaining modern web applications: responsive, scalable frontends with React, TanStack Start and TanStack Router; backend services, REST APIs and server-side features with NestJS and Node.js; TypeScript, database integrations, authentication and application architecture, delivered with the team as reliable, maintainable software.",
			ne: "आधुनिक वेब एप्लिकेसन बनाउने र सम्हाल्ने काम: React, TanStack Start र TanStack Router मा रेस्पोन्सिभ, स्केल हुने फ्रन्टएन्ड; NestJS र Node.js मा ब्याकएन्ड सेवा, REST API र सर्भर-साइड फिचर; TypeScript, डाटाबेस जोडाइ, प्रमाणीकरण र एप्लिकेसन आर्किटेक्चर, टोलीसँग मिलेर भरपर्दो र सम्हाल्न सजिलो सफ्टवेयरका रूपमा।",
		},
	},
	{
		id: "saptacode-technologies",
		company: "Saptacode Technologies",
		role: { en: "Node.js / Next.js Developer Intern", ne: "Node.js / Next.js डेभलपर इन्टर्न" },
		start: "2024-02",
		end: "2024-07",
		location: { en: "Nepal", ne: "नेपाल" },
		summary: {
			en: "A six-month internship in full-stack web development: web applications with Node.js and Next.js, frontend work, backend integration and API development, and how modern teams structure an application and build it together.",
			ne: "फुल-स्ट्याक वेब विकासमा छ महिनाको इन्टर्नसिप: Node.js र Next.js मा वेब एप्लिकेसन, फ्रन्टएन्डको काम, ब्याकएन्ड जोडाइ र API विकास, अनि आधुनिक टोलीले एप्लिकेसनको संरचना कसरी बनाउँछन् र मिलेर कसरी बनाउँछन् भन्ने सिकाइ।",
		},
	},
];
