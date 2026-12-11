import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Permission } from "@/features/rbac/lib/permissions";

/**
 * Every server function file is declared here, so a new one can't ship unguarded
 * by accident: a file in src/functions/ that is in neither list fails the test.
 *
 * GUARDED_FUNCTIONS: each function and the permission it requires, in file order; a pair
 * is an own-records scope (decision 0444): requireAnyPermission lets in either.
 * Add a new feature's functions file here (README, "Test CRUD: the template for
 * new features", step 4).
 */
const GUARDED_FUNCTIONS: Record<
	string,
	ReadonlyArray<[name: string, permission: Permission | readonly [all: Permission, own: Permission]]>
> = {
	"test-crud.ts": [
		["listTestCrud", "test-crud:read"],
		["listTestCrudTags", "test-crud:read"],
		["getTestCrud", "test-crud:read"],
		["isTestCrudSlugFree", "test-crud:read"],
		["createTestCrud", "test-crud:create"],
		["updateTestCrud", ["test-crud:update", "test-crud:update-own"]],
		["setTestCrudStatus", "test-crud:publish"],
		["deleteTestCrud", ["test-crud:delete", "test-crud:delete-own"]],
	],
	"rbac.ts": [
		["listRoles", "roles:read"],
		["listRoleOptions", "users:read"],
		["createRole", "roles:create"],
		["updateRole", "roles:update"],
		["deleteRole", "roles:delete"],
		["updateRolePermissions", "roles:grant"],
		["listUsers", "users:read"],
		["setUserRoles", "users:update"],
		["setUserBanned", "users:ban"],
		["revokeUserSessions", "users:ban"],
		["isUserEmailFree", "users:invite"],
		["inviteUser", "users:invite"],
		// Admins only on top: the service refuses everyone else (decision 0134).
		["impersonateUser", "users:update"],
	],
	"audit.ts": [["listAuditEvents", "audit:read"]],
	"attachments.ts": [
		["getUploadSettings", "attachments:upload"],
		["signImageUpload", "attachments:upload"],
		["confirmImageUpload", "attachments:upload"],
		["discardImageUpload", "attachments:upload"],
	],
	"examples-permissions.ts": [
		["pingExampleReadItems", "test-crud:read"],
		["pingExampleManageRoles", "roles:grant"],
	],
	// portfolio:start
	"portfolio.ts": [
		["getPortfolioProfile", "portfolio:read"],
		["updatePortfolioProfile", "portfolio:update"],
		["listProjects", "portfolio:read"],
		["listProjectOrder", "portfolio:read"],
		["getProject", "portfolio:read"],
		["isProjectSlugFree", "portfolio:read"],
		["createProject", "portfolio:create"],
		["updateProject", "portfolio:update"],
		["setProjectStatus", "portfolio:publish"],
		["deleteProjects", "portfolio:delete"],
		["reorderProjects", "portfolio:update"],
		["listPosts", "portfolio:read"],
		["getPost", "portfolio:read"],
		["isPostSlugFree", "portfolio:read"],
		["createPost", "portfolio:create"],
		["updatePost", "portfolio:update"],
		["setPostStatus", "portfolio:publish"],
		["deletePosts", "portfolio:delete"],
	],
	"portfolio-sections.ts": [
		["listExperience", "portfolio:read"],
		["createExperience", "portfolio:create"],
		["updateExperience", "portfolio:update"],
		["deleteExperience", "portfolio:delete"],
		["reorderExperience", "portfolio:update"],
		["listSkills", "portfolio:read"],
		["createSkill", "portfolio:create"],
		["updateSkill", "portfolio:update"],
		["deleteSkills", "portfolio:delete"],
		["reorderSkills", "portfolio:update"],
		["listProcessSteps", "portfolio:read"],
		["createProcessStep", "portfolio:create"],
		["updateProcessStep", "portfolio:update"],
		["deleteProcessSteps", "portfolio:delete"],
		["reorderProcessSteps", "portfolio:update"],
		["listTestimonials", "portfolio:read"],
		["createTestimonial", "portfolio:create"],
		["updateTestimonial", "portfolio:update"],
		["deleteTestimonials", "portfolio:delete"],
		["reorderTestimonials", "portfolio:update"],
	],
	"portfolio-messages.ts": [
		["listContactMessages", "messages:read"],
		["setContactMessageState", "messages:archive"],
		["deleteContactMessages", "messages:delete"],
	],
	"media.ts": [
		["listMedia", "media:read"],
		["updateMediaAlt", "media:update"],
		["deleteMedia", "media:delete"],
	],
	// portfolio:end
	// apps:start
	"apps/admin.ts": [["getAppsUsage", "apps:read"]],
	"apps/links-admin.ts": [
		["listLinksForModeration", "links:moderate"],
		["setLinksBlocked", "links:moderate"],
		["deleteModeratedLinks", "links:moderate"],
	],
	// apps:end
	// taskline:start
	"taskline-admin/overview.ts": [["getTasklineOverview", "taskline:read"]],
	"taskline-admin/projects.ts": [
		["listTasklineAdminProjects", "taskline:read"],
		["getTasklineAdminProject", "taskline:read"],
		["isTasklineProjectKeyFree", "taskline:manage"],
		["createTasklineAdminProject", "taskline:manage"],
		["updateTasklineAdminProject", "taskline:manage"],
		["setTasklineAdminProjectState", "taskline:manage"],
		["setTasklineAdminProjectArchived", "taskline:manage"],
		["transferTasklineProjectLead", "taskline:manage"],
		["deleteTasklineAdminProject", "taskline:manage"],
		["exportTasklineAdminProject", "taskline:read"],
		["setTasklineAdminProjectMember", "taskline:manage"],
		["removeTasklineAdminProjectMember", "taskline:manage"],
	],
	"taskline-admin/members.ts": [
		["listTasklineMembers", "taskline:read"],
		["listTasklineMemberOptions", "taskline:read"],
		["searchTasklineAccounts", "taskline:manage"],
		["addTasklineMembers", "taskline:manage"],
		["updateTasklineMember", "taskline:manage"],
		["setTasklineMemberInactive", "taskline:manage"],
		["setTasklineMemberActive", "taskline:manage"],
		["listTasklineInvitations", "taskline:read"],
		["inviteTasklineMember", "taskline:manage"],
		["resendTasklineInvitation", "taskline:manage"],
		["revokeTasklineInvitation", "taskline:manage"],
	],
	"taskline-admin/settings.ts": [
		["getTasklineWorkspace", "taskline:configure"],
		["updateTasklineWorkspace", "taskline:configure"],
		["getTasklineWorkflows", "taskline:configure"],
		["updateTasklineWorkflows", "taskline:configure"],
		["createTasklineWorkspaceLabel", "taskline:configure"],
		["updateTasklineWorkspaceLabel", "taskline:configure"],
		["deleteTasklineWorkspaceLabel", "taskline:configure"],
	],
	"taskline-admin/templates.ts": [
		["listTasklineAdminTemplates", "taskline:configure"],
		["createTasklineAdminTemplate", "taskline:configure"],
		["updateTasklineAdminTemplate", "taskline:configure"],
		["deleteTasklineAdminTemplate", "taskline:configure"],
		["createTasklineProjectTemplate", "taskline:configure"],
		["listTasklineAdminTemplateChoices", "taskline:manage"],
	],
	"taskline-admin/reports.ts": [["getTasklineAdminReports", "taskline:read"]],
	"taskline-admin/automations.ts": [
		["listTasklineWorkspaceAutomations", "taskline:configure"],
		["createTasklineWorkspaceAutomation", "taskline:configure"],
		["updateTasklineWorkspaceAutomation", "taskline:configure"],
		["setTasklineWorkspaceAutomationEnabled", "taskline:configure"],
		["deleteTasklineWorkspaceAutomation", "taskline:configure"],
		["previewTasklineWorkspaceAutomation", "taskline:configure"],
	],
	"taskline-admin/fields.ts": [
		["listTasklineWorkspaceFields", "taskline:configure"],
		["createTasklineWorkspaceField", "taskline:configure"],
		["updateTasklineWorkspaceField", "taskline:configure"],
		["deleteTasklineWorkspaceField", "taskline:configure"],
	],
	"taskline-admin/activity.ts": [
		["listTasklineActivity", "taskline:read"],
		["getTasklineActivityOptions", "taskline:read"],
	],
	"taskline-admin/time.ts": [
		["listTasklineTimeEntries", "taskline:time"],
		["getTasklineTimeOptions", "taskline:time"],
		["updateTasklineAdminTimeEntry", "taskline:time"],
		["deleteTasklineAdminTimeEntry", "taskline:time"],
		["setTasklineTimesheetLock", "taskline:time"],
		["getTasklineUtilization", "taskline:time"],
		["exportTasklineTimeEntries", "taskline:time"],
	],
	// taskline:end
	// marquee:start
	"marquee-admin/curation.ts": [
		["searchMarqueeTitles", "marquee:curate"],
		["listMarqueeBillboards", "marquee:read"],
		["getMarqueeBillboard", "marquee:read"],
		["createMarqueeBillboard", "marquee:curate"],
		["updateMarqueeBillboard", "marquee:curate"],
		["reorderMarqueeBillboards", "marquee:curate"],
		["deleteMarqueeBillboards", "marquee:curate"],
		["listMarqueeCollections", "marquee:read"],
		["getMarqueeAdminCollection", "marquee:read"],
		["createMarqueeCollection", "marquee:curate"],
		["updateMarqueeCollection", "marquee:curate"],
		["deleteMarqueeCollections", "marquee:curate"],
		["getMarqueeLayout", "marquee:read"],
		["setMarqueeLayout", "marquee:curate"],
	],
	"marquee-admin/overview.ts": [["getMarqueeOverview", "marquee:read"]],
	"marquee-admin/player-lab.ts": [
		["listMarqueeLabSources", "marquee:configure"],
		["previewMarqueeLabPlayer", "marquee:configure"],
	],
	"marquee-admin/reports.ts": [
		["listMarqueeReports", "marquee:read"],
		["setMarqueeReportStatus", "marquee:moderate"],
	],
	"marquee-admin/settings.ts": [
		["getMarqueeSettings", "marquee:read"],
		["updateMarqueeSettings", "marquee:configure"],
		["setMarqueePlayback", "marquee:configure"],
		["setMarqueeAds", "marquee:configure"],
		["setMarqueeSourceOrder", "marquee:configure"],
		["purgeMarqueeCache", "marquee:configure"],
	],
	"marquee-admin/sources.ts": [
		["listMarqueeSources", "marquee:read"],
		["getMarqueeSource", "marquee:read"],
		["createMarqueeSource", "marquee:configure"],
		["updateMarqueeSource", "marquee:configure"],
		["setMarqueeSourceState", "marquee:configure"],
		["reorderMarqueeSources", "marquee:configure"],
		["deleteMarqueeSources", "marquee:configure"],
	],
	"marquee-admin/titles.ts": [
		["listMarqueeTakedowns", "marquee:read"],
		["blockMarqueeTitle", "marquee:moderate"],
		["unblockMarqueeTitles", "marquee:moderate"],
	],
	// marquee:end
	// chaal:start
	"chaal-admin/lab.ts": [
		["getChaalLab", "chaal:configure"],
		["pingChaalPublicLane", "chaal:configure"],
	],
	"chaal-admin/settings.ts": [
		["getChaalAdminSettings", "chaal:read"],
		["updateChaalSettings", "chaal:configure"],
		["setChaalMaintenance", "chaal:configure"],
		["purgeChaalCache", "chaal:configure"],
	],
	"chaal-admin/connections.ts": [
		["listChaalConnections", "chaal:read"],
		["revokeChaalConnections", "chaal:moderate"],
	],
	"chaal-admin/blocks.ts": [
		["listChaalBlocks", "chaal:read"],
		["blockChaal", "chaal:moderate"],
		["unblockChaal", "chaal:moderate"],
	],
	"chaal-admin/health.ts": [
		["getChaalHealth", "chaal:read"],
		["pingChaalLichess", "chaal:configure"],
	],
	"chaal-admin/overview.ts": [["getChaalOverview", "chaal:read"]],
	"chaal-admin/curation.ts": [
		["getChaalCuration", "chaal:read"],
		["createChaalFeatured", "chaal:curate"],
		["updateChaalFeatured", "chaal:curate"],
		["reorderChaalFeatured", "chaal:curate"],
		["deleteChaalFeatured", "chaal:curate"],
		["setChaalHomeSections", "chaal:curate"],
		["setChaalAnnouncement", "chaal:curate"],
	],
	// chaal:end
	// kharcha:start
	"kharcha-admin/overview.ts": [["getKharchaOverview", "kharcha:read"]],
	"kharcha-admin/settings.ts": [
		["getKharchaAdminSettings", "kharcha:read"],
		["updateKharchaSettings", "kharcha:configure"],
	],
	"kharcha-admin/senders.ts": [
		["listKharchaSenders", "kharcha:read"],
		["setKharchaSenderSuspended", "kharcha:configure"],
	],
	// kharcha:end
	// @new-feature:guarded-functions
};

// apps:start
/**
 * The showcase apps' files (decision 0187): every function runs `requireAppsUser` then
 * `withAppsServices` first. No permission is involved (guests use the apps too); each
 * service scopes every read and write to the caller's own rows (`ownedBy`, tested in
 * tests/server/apps-notes.test.ts and the others).
 */
const APP_FUNCTIONS: Record<string, ReadonlyArray<string>> = {
	"apps/notes.ts": [
		"listNotes",
		"exportNotes",
		"searchNotes",
		"getNote",
		"createNote",
		"updateNote",
		"setNoteFlags",
		"shareNote",
		"unshareNote",
		"deleteNote",
		"getNoteUploadSettings",
		"signNoteImageUpload",
		"confirmNoteImageUpload",
		"discardNoteImageUpload",
	],
	"apps/links.ts": ["listLinks", "getLinkStats", "createLink", "updateLink", "deleteLink"],
	"apps/forms.ts": [
		"listForms",
		"getForm",
		"createForm",
		"updateForm",
		"setFormStatus",
		"deleteForm",
		"getFormResults",
		"exportFormResponses",
	],
	"apps/habits.ts": [
		"getHabitsOverview",
		"exportHabitCheckins",
		"getHabit",
		"createHabit",
		"updateHabit",
		"deleteHabit",
		"setHabitCheckin",
	],
};
// apps:end

// taskline:start
/**
 * Taskline's app files (docs/guides/taskline.md, decision 0204): every function runs
 * `requireTasklineUser` then `withTasklineServices` first (guests included: they may have a sandbox), and
 * its service resolves the workspace and project before anything else (the access
 * matrix: tests/server/taskline-access.test.ts). Its admin files (taskline-admin/) are
 * guarded by permission, in GUARDED_FUNCTIONS.
 */
const TASKLINE_FUNCTIONS: Record<string, ReadonlyArray<string>> = {
	"taskline/home.ts": ["getTasklineNav", "listMyTasklineTasks"],
	"taskline/find.ts": [
		"searchTasklineTasks",
		"listTasklineFindResults",
		"listTasklineSavedViews",
		"createTasklineSavedView",
		"deleteTasklineSavedView",
		"importTasklineTasks",
	],
	"taskline/collab.ts": [
		"addTasklineComment",
		"updateTasklineComment",
		"deleteTasklineComment",
		"followTasklineTask",
		"addTasklineTaskFiles",
		"removeTasklineTaskFile",
		"getTasklineUploadSettings",
		"signTasklineUpload",
		"confirmTasklineUpload",
		"discardTasklineUpload",
	],
	"taskline/inbox.ts": [
		"listTasklineInbox",
		"getTasklineUnread",
		"setTasklineNotificationsRead",
		"getTasklineNotifySettings",
		"setTasklineNotifySettings",
		"getTasklinePushSettings",
		"addTasklinePushSubscription",
		"removeTasklinePushSubscription",
	],
	"taskline/sprints.ts": [
		"createTasklineSprint",
		"updateTasklineSprint",
		"deleteTasklineSprint",
		"startTasklineSprint",
		"completeTasklineSprint",
		"reorderTasklineTask",
		"getTasklineSprintReport",
	],
	"taskline/time.ts": [
		"startTasklineTimer",
		"stopTasklineTimer",
		"recordTasklineTime",
		"updateTasklineTimeEntry",
		"deleteTasklineTimeEntry",
		"setTasklineTimesheetCell",
		"copyTasklineTimesheetWeek",
		"getTasklineTimesheet",
		"getTasklineProjectTime",
	],
	"taskline/timeline.ts": [
		"createTasklineMilestone",
		"updateTasklineMilestone",
		"deleteTasklineMilestone",
		"addTasklineDependency",
		"removeTasklineDependency",
	],
	"taskline/fields.ts": ["createTasklineField", "updateTasklineField", "deleteTasklineField"],
	"taskline/templates.ts": ["listTasklineTemplates"],
	"taskline/reports.ts": ["getTasklineProjectReports"],
	"taskline/automations.ts": [
		"listTasklineAutomations",
		"createTasklineAutomation",
		"updateTasklineAutomation",
		"setTasklineAutomationEnabled",
		"deleteTasklineAutomation",
		"previewTasklineAutomation",
	],
	"taskline/workspaces.ts": ["getTasklineWorkspace", "startTasklineSandbox", "listTasklineMembers"],
	"taskline/projects.ts": [
		"listTasklineProjects",
		"createTasklineProject",
		"updateTasklineProject",
		"setTasklineProjectState",
		"setTasklineProjectArchived",
		"setTasklineProjectStar",
		"joinTasklineProject",
		"listTasklineProjectMembers",
		"setTasklineProjectMember",
		"removeTasklineProjectMember",
		"listTasklineProjectUpdates",
		"createTasklineProjectUpdate",
		"deleteTasklineProjectUpdate",
	],
	"taskline/workflow.ts": [
		"createTasklineStatus",
		"updateTasklineStatus",
		"deleteTasklineStatus",
		"createTasklineLabel",
		"updateTasklineLabel",
		"deleteTasklineLabel",
	],
	"taskline/tasks.ts": [
		"listTasklineTasks",
		"getTasklineTask",
		"createTasklineTask",
		"updateTasklineTask",
		"setTasklineTaskField",
		"moveTasklineTask",
		"setTasklineChecklist",
		"trashTasklineTask",
		"restoreTasklineTask",
		"listTasklineTrash",
		"listTasklineTaskPage",
		"updateTasklineTasks",
		"purgeTasklineTask",
		"listTasklineProjectActivity",
		"getTasklineProjectRev",
		"getTasklineTaskSummary",
		"getTasklineSubtaskSuggestions",
		"getTasklineQuickAdd",
		"getTasklineTaskDraft",
	],
	// @new-feature:taskline-functions
};
// taskline:end

// marquee:start
/**
 * Marquee's catalogue files (decision 0234): open to everyone, signed in or
 * not, so no permission; every function starts with `withMarqueePublic`, whose service
 * (src/server/marquee/catalog/service.ts) is the only way to TMDB and applies takedowns
 * and the cache epoch. Its admin files (marquee-admin/) are guarded by permission, in
 * GUARDED_FUNCTIONS.
 */
const MARQUEE_PUBLIC_FUNCTIONS: Record<string, ReadonlyArray<string>> = {
	"marquee/catalog.ts": [
		"getMarqueeHub",
		"getMarqueeRail",
		"getMarqueeTitle",
		"getMarqueeSeason",
		"getMarqueeCredits",
		"getMarqueePerson",
		"getMarqueeCollection",
		"getMarqueeCurated",
		"getMarqueeSurprise",
		"getMarqueeBanner",
		"getMarqueeAds",
	],
	"marquee/search.ts": ["getMarqueeSearch", "getMarqueeSuggest", "recordMarqueeSearch", "getMarqueeDiscover"],
	"marquee/watch.ts": ["getMarqueeWatch", "getMarqueeParty", "recordMarqueePlay", "reportMarqueeProblem"],
	"marquee/schedule.ts": ["getMarqueeAnimeWeek"],
};

/**
 * Marquee's library, profiles and alerts (decisions 0236, 0240 and 0241): anyone with a session, guests included. Each runs
 * requireMarqueeUser (the session and the active profile) then withMarqueeServices, and
 * acts on that profile only (tests/server/marquee-access.test.ts).
 */
const MARQUEE_FUNCTIONS: Record<string, ReadonlyArray<string>> = {
	"marquee/library.ts": [
		"getMarqueeViewer",
		"getMarqueeContinue",
		"getMarqueeTitleProgress",
		"setMarqueeProgress",
		"setMarqueeWatched",
		"removeMarqueeContinue",
		"rewatchMarqueeTitle",
		"importMarqueeProgress",
		"getMarqueeSaved",
		"setMarqueeListed",
		"setMarqueePersonFavourite",
		"rateMarqueeTitle",
		"getMarqueeLibrary",
		"getMarqueeHistory",
		"removeMarqueeHistory",
		"deleteMarqueeHistory",
		"getMarqueeForYou",
	],
	"marquee/profiles.ts": [
		"getMarqueeProfiles",
		"createMarqueeProfile",
		"updateMarqueeProfile",
		"deleteMarqueeProfile",
		"setMarqueeProfilePin",
		"setMarqueeActiveProfile",
		"setMarqueeDigest",
	],
	"marquee/alerts.ts": ["getMarqueeInbox", "setMarqueeInboxRead", "getMarqueeFollowing"],
	"marquee/party.ts": [
		"createMarqueeParty",
		"joinMarqueeParty",
		"getMarqueePartyToken",
		"pulseMarqueeParty",
		"leaveMarqueeParty",
		"setMarqueePartySource",
		"claimMarqueeParty",
		"stopMarqueeParty",
	],
	// @new-feature:marquee-functions
};
// marquee:end

// chaal:start
/**
 * Chaal's public files (decision 0254): open to everyone, signed in or not, so no
 * permission; every function starts with `withChaalPublic`, whose context holds the only
 * Lichess client (its lanes, cooldowns and cache). Its admin files (chaal-admin/) are guarded
 * by permission, in GUARDED_FUNCTIONS.
 */
const CHAAL_PUBLIC_FUNCTIONS: Record<string, ReadonlyArray<string>> = {
	"chaal/status.ts": ["getChaalStatus"],
	"chaal/home.ts": ["getChaalHome"],
	"chaal/analysis.ts": ["getChaalCloudEval", "getChaalExplorer", "getChaalTablebase", "importChaalGame"],
	"chaal/puzzles.ts": ["getChaalDailyPuzzle", "getChaalPuzzle", "getChaalPuzzleBatch"],
	"chaal/players.ts": [
		"getChaalLeaderboard",
		"getChaalPlayer",
		"getChaalRatingHistory",
		"getChaalPerfStats",
		"getChaalActivity",
		"getChaalPlayerGames",
		"searchChaalPlayers",
		"getChaalReplay",
	],
	"chaal/watch.ts": [
		"getChaalTv",
		"getChaalStreamers",
		"getChaalBroadcasts",
		"getChaalOfficialBroadcasts",
		"searchChaalBroadcasts",
		"getChaalBroadcastTour",
		"getChaalBroadcastRound",
		"getChaalBroadcastGame",
	],
	"chaal/tournaments.ts": ["getChaalTournaments", "getChaalArena", "getChaalSwiss"],
	"chaal/teams.ts": ["getChaalTeams", "searchChaalTeams", "getChaalTeam"],
	"chaal/studies.ts": ["getChaalStudiesBy", "getChaalStudy", "getChaalStudyChapter"],
};

/**
 * Chaal's personal files (decision 0256): anyone with a session, guests included. Each runs
 * requireChaalUser (the session, not blocked) then withChaalServices, and acts on the
 * caller's own connection only (tests/server/chaal-access.test.ts).
 */
const CHAAL_FUNCTIONS: Record<string, ReadonlyArray<string>> = {
	"chaal/connection.ts": ["getChaalConnection", "disconnectChaal"],
	"chaal/preferences.ts": ["getChaalPreferences", "setChaalPreferences", "importChaalPreferences"],
	"chaal/analyses.ts": ["listChaalAnalyses", "getChaalAnalysis", "updateChaalAnalysis", "deleteChaalAnalysis"],
	"chaal/local-games.ts": [
		"listChaalLocalGames",
		"getChaalLocalGame",
		"createChaalLocalGame",
		"deleteChaalLocalGame",
		"importChaalLocalGames",
	],
	"chaal/challenges.ts": [
		"getChaalChallenges",
		"challengeChaalPlayer",
		"createChaalChallenge",
		"acceptChaalChallenge",
		"declineChaalChallenge",
		"cancelChaalChallenge",
		"challengeChaalAi",
		"seekChaalCorrespondence",
		"getChaalPlaying",
	],
	"chaal/live-game.ts": ["getChaalLiveGame", "playChaalMove", "actOnChaalGame", "getChaalChat", "sendChaalChat"],
	"chaal/puzzle-attempts.ts": [
		"recordChaalPuzzleAttempt",
		"importChaalPuzzleAttempts",
		"getChaalPuzzleProgress",
		"getChaalPuzzleReplay",
	],
	"chaal/follows.ts": ["getChaalFollowing", "followChaalPlayer"],
	"chaal/tournament-entry.ts": ["joinChaalTournament", "leaveChaalTournament"],
	"chaal/team-membership.ts": ["getChaalMyTeams", "joinChaalTeam", "leaveChaalTeam"],
	"chaal/my-studies.ts": ["getChaalMyStudies", "copyChaalToStudy"],
	// @new-feature:chaal-functions
};
// chaal:end

// kharcha:start
/**
 * Kharcha's app files (docs/guides/kharcha.md, decision 0277): every function runs
 * `requireKharchaUser` then `withKharchaServices` first (guests have sample data), and its
 * service resolves the expense, payment, group or friend before anything else (the access
 * matrix: tests/server/kharcha-access.test.ts).
 */
const KHARCHA_FUNCTIONS: Record<string, ReadonlyArray<string>> = {
	"kharcha/me.ts": [
		"getKharchaMe",
		"getKharchaRev",
		"getKharchaHome",
		"completeKharchaOnboarding",
		"updateKharchaProfile",
	],
	"kharcha/expenses.ts": [
		"getKharchaExpense",
		"createKharchaExpense",
		"updateKharchaExpense",
		"deleteKharchaExpense",
		"restoreKharchaExpense",
		"setKharchaNotDuplicate",
		"listKharchaSpend",
		"getKharchaMerchants",
	],
	"kharcha/lists.ts": [
		"getKharchaLists",
		"createKharchaCategory",
		"updateKharchaCategory",
		"deleteKharchaCategory",
		"reorderKharchaCategories",
		"createKharchaTag",
		"updateKharchaTag",
		"deleteKharchaTag",
		"createKharchaMethod",
		"updateKharchaMethod",
		"deleteKharchaMethod",
		"reorderKharchaMethods",
		"createKharchaRule",
		"updateKharchaRule",
		"deleteKharchaRule",
		"reorderKharchaRules",
	],
	"kharcha/receipts.ts": [
		"getKharchaUploadSettings",
		"signKharchaUpload",
		"confirmKharchaUpload",
		"discardKharchaUpload",
		"createKharchaDraft",
		"deleteKharchaDraft",
		"getKharchaReceiptReading",
	],
	"kharcha/payments.ts": [
		"getKharchaPayment",
		"createKharchaPayment",
		"updateKharchaPayment",
		"deleteKharchaPayment",
		"restoreKharchaPayment",
	],
	"kharcha/groups.ts": [
		"listKharchaGroups",
		"getKharchaGroup",
		"createKharchaGroup",
		"updateKharchaGroup",
		"setKharchaGroupArchived",
		"addKharchaGroupMember",
		"addKharchaNewGroupMember",
		"removeKharchaGroupMember",
		"leaveKharchaGroup",
		"getKharchaGroupTotals",
	],
	"kharcha/friends.ts": ["listKharchaFriends", "addKharchaFriend", "updateKharchaFriend", "setKharchaFriendEmail"],
	"kharcha/threads.ts": ["listKharchaPeople", "getKharchaGroupThread", "getKharchaFriendThread"],
	"kharcha/invites.ts": ["inviteKharchaFriend", "acceptKharchaInvite"],
	"kharcha/settle.ts": ["getKharchaSettleUp", "remindKharchaFriend"],
	"kharcha/conversations.ts": [
		"createKharchaComment",
		"updateKharchaComment",
		"deleteKharchaComment",
		"reactKharchaComment",
		"setKharchaThreadRead",
		"setKharchaNotificationsRead",
		"updateKharchaNotifySettings",
		"getKharchaPushSettings",
		"addKharchaPushSubscription",
		"removeKharchaPushSubscription",
		"setKharchaFocus",
	],
	"kharcha/spend.ts": [
		"getKharchaSpendChart",
		"exportKharchaSpend",
		"updateKharchaExpenses",
		"createKharchaSearch",
		"setKharchaSearchName",
		"reorderKharchaSearches",
		"deleteKharchaSearch",
		"importKharchaSpend",
	],
	"kharcha/budgets.ts": ["listKharchaBudgets", "createKharchaBudget", "updateKharchaBudget", "deleteKharchaBudget"],
	"kharcha/recurring.ts": [
		"listKharchaRecurring",
		"createKharchaRecurring",
		"updateKharchaRecurring",
		"setKharchaRecurringPaused",
		"skipKharchaRecurring",
		"deleteKharchaRecurring",
	],
	"kharcha/insights.ts": ["getKharchaInsightsOverview", "getKharchaInsightsTrends", "getKharchaStatement"],
	// @new-feature:kharcha-functions
};
// kharcha:end

/**
 * Files whose functions deliberately don't require a permission, with why, and
 * the functions they hold (adding one to these files also needs a look here).
 */
const UNGUARDED_FILES: Record<string, { why: string; functions: ReadonlyArray<string> }> = {
	"auth.ts": {
		why: "the session itself; per-user functions use requireUser (account changes requireAccountOwner), the admin gate requireAdminAccess",
		functions: [
			"getSession",
			"getAuthFeatures",
			"getAdminAccess",
			"listMySessions",
			"revokeMySession",
			"getAccountSecurity",
			"setMyPassword",
			"stopImpersonating",
		],
	},
	"admin.ts": {
		why: "the admin area's gate (requireAdminAccess); the dashboard fills only the parts whose read permission the user holds",
		functions: ["getDashboard"],
	},
	"guests.ts": {
		why: "moves this browser's guest data to the signed-in account (requireUser: accounts only; the guest comes from a signed httpOnly cookie, decision 0186)",
		functions: ["claimGuestData"],
	},
	// portfolio:start
	"portfolio-public.ts": {
		why: "the portfolio's public pages and contact form: published content only; drafts only in a preview the handler grants to a session holding portfolio:read; the form is rate limited, Turnstile-checked and honeypotted",
		functions: [
			"getPublicProfile",
			"getHome",
			"getWork",
			"getCaseStudy",
			"getAbout",
			"getJournal",
			"getArticle",
			// apps:start
			"getAppCaseStudies",
			// apps:end
			"submitContactMessage",
			"submitContactForm",
		],
	},
	// portfolio:end
	// apps:start
	"apps/notes-public.ts": {
		why: "the public page of a shared note: only a note its owner (an account) shared, by its random token (decision 0190)",
		functions: ["getSharedNote"],
	},
	"apps/forms-public.ts": {
		why: "a published form's public page and its submissions: only an account's published form, by its random slug; submissions are honeypotted, Turnstile-checked, rate limited per sender and checked against the form's own schema (decision 0195)",
		functions: ["getPublicForm", "submitFormResponse"],
	},
	// apps:end
	// kharcha:start
	"kharcha/join.ts": {
		why: "an invite link's public lookup: who sent it, its group and whether it is open, by its random token, rate limited per visitor; taking it needs a session (kharcha/invites.ts, decision 0284)",
		functions: ["getKharchaInvite"],
	},
	// kharcha:end
	"test-crud-public.ts": {
		why: "dev-only /dev/test-crud reads (requireDev); the repository only returns published rows",
		functions: ["listPublicTestCrud", "getPublicTestCrud"],
	},
	"stack.ts": {
		why: "dev-only /dev/stack data (static, requireDev)",
		functions: ["listStack", "getStackStats"],
	},
	"learn.ts": {
		why: "dev-only /dev/docs data, built from the source (requireDev)",
		functions: ["getLearnCourse", "getLearnLesson", "getLearnReference", "searchLearn"],
	},
	"sikai.ts": {
		why: "dev-only /dev/learn (Sikai, the course): the course built from the source (requireDev); a learner's progress and quiz answers, scoped to the caller, guests included (requireSikaiUser, which refuses outside a dev build too, decisions 0451, 0452)",
		functions: [
			"getSikaiCourse",
			"getSikaiLesson",
			"searchSikai",
			"getSikaiProgress",
			"setSikaiRead",
			"getSikaiAnswers",
			"submitSikaiAnswer",
		],
	},
	"health.ts": { why: "public health check", functions: ["getDbHealth"] },
	"feature-flags.ts": { why: "public feature flags for the current visitor", functions: ["getHomeFlags"] },
	"dev.ts": { why: "dev-only /dev/forms preview (requireDev)", functions: ["previewRichText"] },
	"examples.ts": {
		why: "dev-only /dev/examples, requireDev on each",
		functions: [
			"getExampleSnapshot",
			"getSlowExample",
			"listExampleTasks",
			"getExampleTask",
			"setExampleTasksDone",
			"createExampleTask",
			"deleteExampleTasks",
			"resetExampleTasks",
			"submitExampleSignup",
			"getExampleFailure",
			"listExampleEvents",
			"listExampleMessages",
			"sendExampleMessage",
			"resetExampleMessages",
			"submitExampleContact",
			"startExampleJob",
		],
	},
	// @new-feature:unguarded-functions
};

const DIR = "src/functions";

/**
 * Every server-function file under src/functions, as a path relative to it (e.g. "rbac.ts",
 * "apps/notes.ts"). Subfolders count too, so a file can't escape this test by living in
 * one; `_lib/` holds helpers for these files, not server functions.
 */
const functionFiles = (dir = DIR, prefix = ""): string[] =>
	readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		if (entry.isDirectory())
			return entry.name === "_lib" ? [] : functionFiles(`${dir}/${entry.name}`, `${prefix}${entry.name}/`);
		return entry.name.endsWith(".ts") ? [`${prefix}${entry.name}`] : [];
	});

/** The exported server functions of a file, in order, with their source. */
const serverFunctions = (file: string) =>
	readFileSync(`${DIR}/${file}`, "utf8")
		.split("export const ")
		.slice(1)
		.filter((definition) => definition.includes("createServerFn("))
		.map((definition) => ({ name: definition.split(" ")[0] ?? "", definition }));

describe("guarded server functions", () => {
	it("every file in src/functions is declared as guarded or deliberately unguarded", () => {
		const files = functionFiles();
		const declared = [
			...Object.keys(GUARDED_FUNCTIONS),
			...Object.keys(UNGUARDED_FILES),
			...Object.keys(APP_FUNCTIONS), // @apps
			...Object.keys(TASKLINE_FUNCTIONS), // @taskline
			...Object.keys(MARQUEE_PUBLIC_FUNCTIONS), // @marquee
			...Object.keys(MARQUEE_FUNCTIONS), // @marquee
			...Object.keys(CHAAL_PUBLIC_FUNCTIONS), // @chaal
			...Object.keys(CHAAL_FUNCTIONS), // @chaal
			...Object.keys(KHARCHA_FUNCTIONS), // @kharcha
		];
		expect(files.filter((file) => !declared.includes(file))).toEqual([]);
		expect(declared.filter((file) => !files.includes(file))).toEqual([]);
	});

	// The middleware itself is tested in auth-middleware.test.ts (anonymous -> UNAUTHORIZED,
	// missing permission -> FORBIDDEN). This guards that no function skips it or checks
	// the wrong permission. The live 403 replay is recorded in decision 0095.
	// `withServices` may follow it (decision 0173): it builds nothing for a refused call.
	for (const [file, expected] of Object.entries(GUARDED_FUNCTIONS)) {
		it(`every function in ${file} runs requirePermission (or requireAnyPermission) with its permission first`, () => {
			const functions = serverFunctions(file);
			expect(functions.map((fn) => fn.name)).toEqual(expected.map(([name]) => name));
			for (const [index, { definition }] of functions.entries()) {
				const permission = expected[index]?.[1];
				const guard =
					typeof permission === "string"
						? `requirePermission\\("${permission}"\\)`
						: `requireAnyPermission\\("${permission?.[0]}", "${permission?.[1]}"\\)`;
				expect(definition).toMatch(
					new RegExp(
						`= createServerFn\\(\\{ method: "(GET|POST)" \\}\\)\\s*\\.middleware\\(\\[${guard}(, withServices)?\\]\\)`,
					),
				);
			}
		});
	}

	// apps:start
	for (const [file, expected] of Object.entries(APP_FUNCTIONS)) {
		it(`every function in ${file} runs requireAppsUser and withAppsServices first`, () => {
			const functions = serverFunctions(file);
			expect(functions.map((fn) => fn.name)).toEqual(expected);
			for (const { definition } of functions) {
				expect(definition).toMatch(
					/= createServerFn\(\{ method: "(GET|POST)" \}\)\s*\.middleware\(\[requireAppsUser, withAppsServices\]\)/,
				);
			}
		});
	}
	// apps:end

	// taskline:start
	for (const [file, expected] of Object.entries(TASKLINE_FUNCTIONS)) {
		it(`every function in ${file} runs requireTasklineUser and withTasklineServices first`, () => {
			const functions = serverFunctions(file);
			expect(functions.map((fn) => fn.name)).toEqual(expected);
			for (const { definition } of functions) {
				expect(definition).toMatch(
					/= createServerFn\(\{ method: "(GET|POST)" \}\)\s*\.middleware\(\[requireTasklineUser, withTasklineServices\]\)/,
				);
			}
		});
	}
	// taskline:end

	// marquee:start
	for (const [file, expected] of Object.entries(MARQUEE_PUBLIC_FUNCTIONS)) {
		it(`every function in ${file} runs withMarqueePublic first`, () => {
			const functions = serverFunctions(file);
			expect(functions.map((fn) => fn.name)).toEqual(expected);
			for (const { definition } of functions) {
				// Reads are GETs; the watch page's two writes (a playback's measurements, a report) are rate-limited POSTs.
				expect(definition).toMatch(
					/= createServerFn\(\{ method: "(GET|POST)" \}\)\s*\.middleware\(\[withMarqueePublic\]\)/,
				);
			}
		});
	}

	for (const [file, expected] of Object.entries(MARQUEE_FUNCTIONS)) {
		it(`every function in ${file} runs requireMarqueeUser and withMarqueeServices first`, () => {
			const functions = serverFunctions(file);
			expect(functions.map((fn) => fn.name)).toEqual(expected);
			for (const { definition } of functions) {
				expect(definition).toMatch(
					/= createServerFn\(\{ method: "(GET|POST)" \}\)\s*\.middleware\(\[requireMarqueeUser, withMarqueeServices\]\)/,
				);
			}
		});
	}
	// marquee:end

	// chaal:start
	for (const [file, expected] of Object.entries(CHAAL_PUBLIC_FUNCTIONS)) {
		it(`every function in ${file} runs withChaalPublic first`, () => {
			const functions = serverFunctions(file);
			expect(functions.map((fn) => fn.name)).toEqual(expected);
			for (const { definition } of functions) {
				expect(definition).toMatch(
					/= createServerFn\(\{ method: "(GET|POST)" \}\)\s*\.middleware\(\[withChaalPublic\]\)/,
				);
			}
		});
	}

	for (const [file, expected] of Object.entries(CHAAL_FUNCTIONS)) {
		it(`every function in ${file} runs requireChaalUser and withChaalServices first`, () => {
			const functions = serverFunctions(file);
			expect(functions.map((fn) => fn.name)).toEqual(expected);
			for (const { definition } of functions) {
				expect(definition).toMatch(
					/= createServerFn\(\{ method: "(GET|POST)" \}\)\s*\.middleware\(\[requireChaalUser, withChaalServices\]\)/,
				);
			}
		});
	}
	// chaal:end

	// kharcha:start
	for (const [file, expected] of Object.entries(KHARCHA_FUNCTIONS)) {
		it(`every function in ${file} runs requireKharchaUser and withKharchaServices first`, () => {
			const functions = serverFunctions(file);
			expect(functions.map((fn) => fn.name)).toEqual(expected);
			for (const { definition } of functions) {
				expect(definition).toMatch(
					/= createServerFn\(\{ method: "(GET|POST)" \}\)\s*\.middleware\(\[requireKharchaUser, withKharchaServices\]\)/,
				);
			}
		});
	}
	// kharcha:end

	for (const [file, { functions }] of Object.entries(UNGUARDED_FILES)) {
		it(`${file} holds only its declared functions`, () => {
			expect(serverFunctions(file).map((fn) => fn.name)).toEqual(functions);
		});
	}
});
