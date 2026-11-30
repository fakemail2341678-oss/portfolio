import { createServerFn } from "@tanstack/react-start";
import {
	type AdminTemplates,
	adminCreateTemplateInputSchema,
	adminDeleteTemplateInputSchema,
	adminUpdateTemplateInputSchema,
	type SavedProjectTemplate,
	saveProjectAsTemplateInputSchema,
} from "@/features/taskline/admin/schema";
import type { TemplateChoice } from "@/features/taskline/types";
import { zodInput } from "@/functions/_lib/validator";
import { requirePermission } from "@/middleware/auth";
import { withServices } from "@/middleware/services";
import * as templates from "@/server/taskline/admin/templates";

/** /admin/taskline/templates: the team's templates beside the built-ins (Task 57; `taskline:configure`, audited). */

// list: bounded, the team's templates (TEMPLATES_MAX, 100) beside the built-ins, the page that edits them.
export const listTasklineAdminTemplates = createServerFn({ method: "GET" })
	.middleware([requirePermission("taskline:configure"), withServices])
	.handler(({ context }): Promise<AdminTemplates> => templates.listTemplates(context));

export const createTasklineAdminTemplate = createServerFn({ method: "POST" })
	.middleware([requirePermission("taskline:configure"), withServices])
	.validator(zodInput(adminCreateTemplateInputSchema))
	.handler(({ data, context }): Promise<AdminTemplates> => templates.createTemplate(context, data));

export const updateTasklineAdminTemplate = createServerFn({ method: "POST" })
	.middleware([requirePermission("taskline:configure"), withServices])
	.validator(zodInput(adminUpdateTemplateInputSchema))
	.handler(({ data, context }): Promise<AdminTemplates> => templates.updateTemplate(context, data));

export const deleteTasklineAdminTemplate = createServerFn({ method: "POST" })
	.middleware([requirePermission("taskline:configure"), withServices])
	.validator(zodInput(adminDeleteTemplateInputSchema))
	.handler(({ data, context }): Promise<AdminTemplates> => templates.deleteTemplate(context, data));

/** "Save project as template", from the admin's project page. */
export const createTasklineProjectTemplate = createServerFn({ method: "POST" })
	.middleware([requirePermission("taskline:configure"), withServices])
	.validator(zodInput(saveProjectAsTemplateInputSchema))
	.handler(({ data, context }): Promise<SavedProjectTemplate> => templates.saveProjectAsTemplate(context, data));

/** What the admin's "New project" offers: whoever creates projects there (`taskline:manage`). */
// list: bounded, a picker's options: the built-ins and the team's templates (TEMPLATES_MAX, 100).
export const listTasklineAdminTemplateChoices = createServerFn({ method: "GET" })
	.middleware([requirePermission("taskline:manage"), withServices])
	.handler(({ context }): Promise<TemplateChoice[]> => templates.listTemplateChoices(context));
