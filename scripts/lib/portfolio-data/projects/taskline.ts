import { sourceOf } from "../source.ts"; // @taskline
import type { ProjectRecord } from "../types.ts";

/** Taskline (Part 5): the numbers are decision 0227's, measured on a 10,000-task seed. */
export const taskline = {
	slug: "taskline",
	title: "Taskline",
	client: { en: "Own product", ne: "आफ्नै प्रोडक्ट" },
	year: 2026,
	disciplines: ["product", "frontend", "backend"],
	role: { en: "Design and engineering", ne: "डिजाइन र इन्जिनियरिङ" },
	duration: { en: "Built in 2026", ne: "२०२६ मा बनेको" },
	summary: {
		en: "A project tracker for teams: board, list, calendar, timeline and backlog over the same tasks, with automations, notifications and a sandbox visitors can try.",
		ne: "टोलीका लागि परियोजना ट्र्याकर: एउटै कामहरूमाथि बोर्ड, सूची, क्यालेन्डर, टाइमलाइन र ब्याकलग, स्वचालन, सूचना र आगन्तुकले चलाएर हेर्न सक्ने स्यान्डबक्ससहित।",
	},
	stack: ["TanStack Start", "React", "TanStack DB", "PostgreSQL", "Drizzle", "Better Auth"],
	featured: true,
	cover: { motif: "blocks", glyph: "T" },
	appSlug: "taskline", // @apps
	links: [],
	// taskline:start
	source: sourceOf(
		"src/features/taskline",
		"docs/guides/taskline.md",
		"docs/decisions/05-taskline.md#0203-taskline-one-team-workspace-and-a-sandbox-per-user-in-a-layer-of-its-own",
	),
	// taskline:end
	metrics: [
		{
			value: 907,
			format: "ms",
			label: { en: "A board of 8,000 tasks, on the server", ne: "८,००० कामको बोर्ड, सर्भरमा" },
		},
		{ value: 98, format: "ms", label: { en: "A page of the list, default sort", ne: "सूचीको एउटा पेज, सामान्य क्रममा" } },
		{ value: 85, format: "ms", label: { en: "The list, grouped by status", ne: "स्थितिअनुसार समूहबद्ध सूची" } },
	],
	body: [
		{
			kind: "chapter",
			title: { en: "What it is", ne: "यो के हो" },
			body: [
				{
					en: "Workspaces hold projects, and projects hold tasks. Each project shows its tasks as a board, a list, a calendar, a timeline or a backlog, and every view reads the same rows. Members are told about what concerns them in an inbox and by email.",
					ne: "वर्कस्पेसमा परियोजना हुन्छन्, र परियोजनामा कामहरू। हरेक परियोजनाले आफ्ना कामलाई बोर्ड, सूची, क्यालेन्डर, टाइमलाइन वा ब्याकलगमा देखाउँछ, र हरेक दृश्यले उही पङ्क्ति पढ्छ। सदस्यहरूलाई उनीहरूसँग सम्बन्धित कुरा इनबक्समा र इमेलबाट जानकारी दिइन्छ।",
				},
			],
		},
		{
			kind: "chapter",
			title: { en: "How it is built", ne: "कसरी बनाइएको छ" },
			body: [
				{
					en: "Every page renders on the server with its data. Every server function resolves the workspace and the project before it reads or writes, and a test holds every operation to its access matrix. A write shows at once and is sent through one write hook, and notifications are written in the same transaction as the change they describe.",
					ne: "हरेक पेज आफ्नो डाटासहित सर्भरमै रेन्डर हुन्छ। हरेक सर्भर फङ्सनले पढ्नु वा लेख्नुअघि वर्कस्पेस र परियोजना पहिचान गर्छ, र एउटा टेस्टले हरेक कामलाई पहुँच तालिकासँग मिलाउँछ। परिवर्तन तुरुन्तै देखिन्छ र एउटै लेखन हुकबाट पठाइन्छ, र सूचना त्यही परिवर्तनको ट्रान्ज्याक्सनमै लेखिन्छ।",
				},
			],
		},
		{
			kind: "architecture",
			caption: {
				en: "The server is the authority: the page asks, the service checks access, then reads or writes.",
				ne: "सर्भर नै अधिकार हो: पेजले सोध्छ, सेवाले पहुँच जाँच्छ, अनि पढ्छ वा लेख्छ।",
			},
			nodes: [
				{ id: "page", label: { en: "Pages", ne: "पेजहरू" }, detail: "TanStack Start", tier: "client" },
				{ id: "fns", label: { en: "Server functions", ne: "सर्भर फङ्सन" }, detail: "access first", tier: "service" },
				{ id: "db", label: { en: "Database", ne: "डाटाबेस" }, detail: "PostgreSQL", tier: "data" },
			],
			edges: [
				["page", "fns"],
				["fns", "db"],
			],
		},
		{
			kind: "chapter",
			title: { en: "Rules that never set each other off", ne: "एकअर्कालाई नचलाउने नियम" },
			body: [
				{
					en: "A project's rules act when a task changes status, when a sprint starts or once a day, and a task can repeat on a schedule. A write that may fire a rule hands its events to the engine at the end of its own transaction. The engine writes through the repositories, never through the services, so one rule never sets off another.",
					ne: "परियोजनाका नियमहरू कामको स्थिति बदलिँदा, स्प्रिन्ट सुरु हुँदा वा दिनको एक पटक चल्छन्, र कुनै काम तालिकाअनुसार दोहोरिन सक्छ। नियम चलाउन सक्ने लेखनले आफ्नै ट्रान्ज्याक्सनको अन्त्यमा घटनाहरू इन्जिनलाई दिन्छ। इन्जिनले सेवाबाट होइन, रिपोजिटरीबाट लेख्छ, त्यसैले एउटा नियमले अर्को नियम कहिल्यै चलाउँदैन।",
				},
			],
		},
		{
			kind: "chapter",
			title: { en: "Made for the keyboard", ne: "किबोर्डका लागि बनेको" },
			body: [
				{
					en: "C makes a task, G and a letter open a page, J and K move between tasks, and S, A and P set the status, the assignee and the priority. Two quick edits of one task wait their turn in that task's own queue, so the second never conflicts with the first.",
					ne: "C ले काम बनाउँछ, G र एउटा अक्षरले पेज खोल्छ, J र K ले कामहरूबीच सार्छ, र S, A र P ले स्थिति, जिम्मेवार व्यक्ति र प्राथमिकता तोक्छन्। एउटै कामका दुई छिटा सम्पादन त्यही कामको आफ्नै लाइनमा पालो पर्खन्छन्, त्यसैले दोस्रो पहिलोसँग कहिल्यै बाझिँदैन।",
				},
			],
		},
		{
			kind: "code",
			language: "ts",
			caption: {
				en: "Every server function is the same chain: who may call it, the services, the checked input and one call into a service.",
				ne: "हरेक सर्भर फङ्सन एउटै शृङ्खला हो: कसले बोलाउन पाउँछ, सेवाहरू, जाँचिएको इनपुट र सेवामा एउटा कल।",
			},
			code: 'export const moveTasklineTask = createServerFn({ method: "POST" })\n\t.middleware([requireTasklineUser, withTasklineServices])\n\t.validator(zodInput(moveTaskInputSchema))\n\t.handler(({ data, context }): Promise<TaskSummary> => tasks.moveTask(context, data));',
		},
		{
			kind: "screens",
			shots: [
				{ screen: "taskline-board", caption: { en: "The board", ne: "बोर्ड" } },
				{ screen: "taskline-list", caption: { en: "The list, grouped by status", ne: "स्थितिअनुसार समूहबद्ध सूची" } },
				{ screen: "taskline-task", caption: { en: "A task's page", ne: "कामको पेज" } },
			],
		},
	],
} satisfies ProjectRecord;
