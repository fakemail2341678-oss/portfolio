/**
 * The lists the database tests read (tests/server/db-budgets.test.ts, db-explain.test.ts), with the
 * stand-ins they need.
 */
import { auditList } from "@/features/audit/search";
import { chaalBlockList } from "@/features/chaal/admin/search"; // @chaal
import { spendListInput } from "@/features/kharcha/search"; // @kharcha
import { marqueeReportList, marqueeTakedownList } from "@/features/marquee/admin/search"; // @marquee
import { mediaList } from "@/features/media/search"; // @portfolio
import { messageList, postList, projectList } from "@/features/portfolio/search"; // @portfolio
import { userList } from "@/features/rbac/search";
import * as tasklineSearch from "@/features/taskline/admin/search"; // @taskline
import { taskListInputSchema } from "@/features/taskline/schema"; // @taskline
import { inboxFeed } from "@/features/taskline/search"; // @taskline
import { testCrudList } from "@/features/test-crud/search";
import type { ImageStore } from "@/server/attachments/cloudinary";
import { listAuditEvents } from "@/server/audit/repository";
import { listBlocks } from "@/server/chaal/admin/blocks"; // @chaal
import type { Db } from "@/server/db/types";
import { listSenders } from "@/server/kharcha/admin/senders"; // @kharcha
import { listSpend } from "@/server/kharcha/spend/service"; // @kharcha
import { listReports } from "@/server/marquee/admin/reports"; // @marquee
import { listTakedowns } from "@/server/marquee/admin/takedowns"; // @marquee
import { listMedia } from "@/server/media/repository"; // @portfolio
import { listMessages } from "@/server/portfolio/messages/repository"; // @portfolio
import { listPosts } from "@/server/portfolio/posts/repository"; // @portfolio
import { listProjects } from "@/server/portfolio/projects/repository"; // @portfolio
import { listUsers } from "@/server/rbac/repository";
import * as tasklineActivity from "@/server/taskline/admin/activity"; // @taskline
import * as tasklineMembers from "@/server/taskline/admin/members"; // @taskline
import * as tasklineProjects from "@/server/taskline/admin/projects"; // @taskline
import * as tasklineTime from "@/server/taskline/admin/time"; // @taskline
import * as tasklineInbox from "@/server/taskline/notify/inbox"; // @taskline
import * as tasklineTasks from "@/server/taskline/tasks/service"; // @taskline
import { listTestCrud } from "@/server/test-crud/repository";
import { KHARCHA_VOLUME_USER } from "../../scripts/seed/kharcha"; // @kharcha
import { stableId } from "../../scripts/seed/kit"; // @taskline
import { VOLUME_INBOX } from "../../scripts/seed/taskline"; // @taskline

/** Lists with images only build their URLs: a store that answers them without Cloudinary. */
const store = {
	url: () => "https://res.cloudinary.test/image.jpg",
	original: () => "https://res.cloudinary.test/file.pdf",
	owns: () => true,
} as unknown as ImageStore;

/** Row flags for lists with an own-records scope (decision 0444): costs no query, so any answer does. */
const EVERY_ROW = () => ({ canEdit: true, canDelete: true });

/** A list of one layer: its name, its query budget and a page of it (db-budgets, db-explain). */
export type List = { name: string; budget: number; run: (db: Db, pageSize: number, q?: string) => Promise<unknown> };

/** One page of `pageSize` (and `q`) through a list's input schema. */
export const page = <T>(schema: { parse: (value: unknown) => T }, pageSize: number, q = "") =>
	schema.parse(q ? { pageSize, q } : { pageSize });

/**
 * Every layer's admin and content lists (decision 0302): db-budgets counts their queries and
 * db-explain times them on the volume seed (0303). A layer's new list adds its row.
 */
export const LISTS: List[] = [
	{
		name: "test-crud",
		budget: 3,
		run: (db, size, q) => listTestCrud(db, page(testCrudList.input, size, q), store, EVERY_ROW),
	},
	{ name: "rbac users", budget: 3, run: (db, size, q) => listUsers(db, page(userList.input, size, q)) },
	{ name: "media", budget: 5, run: (db, size, q) => listMedia(db, page(mediaList.input, size, q), store) }, // @portfolio
	{ name: "audit", budget: 2, run: (db, size, q) => listAuditEvents(db, page(auditList.input, size, q)) },
	// portfolio:start
	{
		name: "portfolio projects",
		budget: 2,
		run: (db, size, q) => listProjects(db, page(projectList.input, size, q), store),
	},
	{ name: "portfolio posts", budget: 2, run: (db, size, q) => listPosts(db, page(postList.input, size, q), store) },
	{ name: "portfolio messages", budget: 2, run: (db, size, q) => listMessages(db, page(messageList.input, size, q)) },
	// portfolio:end
	// taskline:start
	{
		name: "taskline members",
		budget: 6,
		run: (db, size, q) => tasklineMembers.list({ db }, page(tasklineSearch.adminMemberList.input, size, q)),
	},
	{
		name: "taskline projects",
		budget: 6,
		run: (db, size, q) => tasklineProjects.list({ db }, page(tasklineSearch.adminProjectList.input, size, q)),
	},
	{
		name: "taskline activity",
		budget: 7,
		run: (db, size, q) => tasklineActivity.list({ db }, page(tasklineSearch.adminActivityList.input, size, q)),
	},
	{
		name: "taskline time",
		budget: 7,
		run: (db, size, q) => tasklineTime.list({ db }, page(tasklineSearch.adminTimeList.input, size, q)),
	},
	{
		// The app's list view of the volume's project, read by someone with taskline:read and no member row.
		name: "taskline tasks",
		budget: 7,
		run: (db, size, q) =>
			tasklineTasks.listTaskPage(
				{ db, user: { id: "taskline-volume-reader", isGuest: false, permissions: ["taskline:read"] } },
				taskListInputSchema.parse({ ws: "team", key: "V1", pageSize: size, ...(q ? { q } : {}) }),
			),
	},
	{
		// A feed (0323): one page of 30 whatever the page size, from the volume's inbox.
		name: "taskline inbox",
		budget: 1,
		run: (db, _size, q) =>
			tasklineInbox.listInbox(
				{ db, user: { id: stableId("user", VOLUME_INBOX), isGuest: false, permissions: [] } },
				{ ...inboxFeed.defaults, filter: "all", q: q ?? "" },
			),
	},
	// taskline:end
	// marquee:start
	{
		name: "marquee reports",
		budget: 3,
		run: (db, size, q) => listReports({ db }, page(marqueeReportList.input, size, q)),
	},
	{
		name: "marquee takedowns",
		budget: 3,
		run: (db, size, q) => listTakedowns({ db }, page(marqueeTakedownList.input, size, q)),
	},
	// marquee:end
	// chaal:start
	{ name: "chaal blocks", budget: 2, run: (db, size, q) => listBlocks({ db }, page(chaalBlockList.input, size, q)) },
	// chaal:end
	// kharcha:start
	{ name: "kharcha senders", budget: 3, run: (db) => listSenders(db) },
	{
		// The app's Spend (Task 114): a page of Asha's expenses and payments, the volume's among them.
		name: "kharcha spend",
		budget: 13,
		run: (db, size, q) =>
			listSpend(
				{ db, user: { id: KHARCHA_VOLUME_USER, isGuest: false, permissions: [] } },
				page(spendListInput, size, q),
			),
	},
	// kharcha:end
];
