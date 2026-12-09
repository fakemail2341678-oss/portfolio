import { m } from "@/paraglide/messages";
import type { AuditAction, AuditTarget } from "./schema";

/**
 * An action's localized name, or the action as recorded when no layer names it any more (a
 * row written before `pnpm strip-demo` removed its layer): the dashboard and the log both show it.
 */
export const auditActionLabel = (action: string): string =>
	(AUDIT_ACTION_LABELS as Partial<Record<string, () => string>>)[action]?.() ?? action;

/** Localized names, called at render time. The Record types make every action and target have one. */
export const AUDIT_ACTION_LABELS: Record<AuditAction, () => string> = {
	"role.create": m.audit_action_role_create,
	"role.update": m.audit_action_role_update,
	"role.delete": m.audit_action_role_delete,
	"role.permissions": m.audit_action_role_permissions,
	"user.invite": m.audit_action_user_invite,
	"user.roles": m.audit_action_user_roles,
	"user.ban": m.audit_action_user_ban,
	"user.unban": m.audit_action_user_unban,
	"user.sessions-revoke": m.audit_action_user_sessions_revoke,
	"user.impersonate": m.audit_action_user_impersonate,
	"user.impersonate-stop": m.audit_action_user_impersonate_stop,
	"account.password-change": m.audit_action_account_password_change,
	"account.password-reset": m.audit_action_account_password_reset,
	"account.password-set": m.audit_action_account_password_set,
	"account.email-change": m.audit_action_account_email_change,
	"account.two-factor-enable": m.audit_action_account_two_factor_enable,
	"account.two-factor-disable": m.audit_action_account_two_factor_disable,
	"account.passkey-add": m.audit_action_account_passkey_add,
	"account.passkey-remove": m.audit_action_account_passkey_remove,
	"account.link": m.audit_action_account_link,
	"account.unlink": m.audit_action_account_unlink,
	"test-crud.create": m.audit_action_test_crud_create,
	"test-crud.update": m.audit_action_test_crud_update,
	"test-crud.publish": m.audit_action_test_crud_publish,
	"test-crud.unpublish": m.audit_action_test_crud_unpublish,
	"test-crud.delete": m.audit_action_test_crud_delete,
	// portfolio:start
	"profile.update": m.audit_action_profile_update,
	"project.create": m.audit_action_project_create,
	"project.update": m.audit_action_project_update,
	"project.publish": m.audit_action_project_publish,
	"project.unpublish": m.audit_action_project_unpublish,
	"project.delete": m.audit_action_project_delete,
	"project.reorder": m.audit_action_project_reorder,
	"post.create": m.audit_action_post_create,
	"post.update": m.audit_action_post_update,
	"post.publish": m.audit_action_post_publish,
	"post.unpublish": m.audit_action_post_unpublish,
	"post.delete": m.audit_action_post_delete,
	"portfolio-section.create": m.audit_action_portfolio_section_create,
	"portfolio-section.update": m.audit_action_portfolio_section_update,
	"portfolio-section.delete": m.audit_action_portfolio_section_delete,
	"portfolio-section.reorder": m.audit_action_portfolio_section_reorder,
	"message.archive": m.audit_action_message_archive,
	"message.unarchive": m.audit_action_message_unarchive,
	"message.delete": m.audit_action_message_delete,
	"media.update": m.audit_action_media_update,
	"media.delete": m.audit_action_media_delete,
	// portfolio:end
	// apps:start
	"link.block": m.audit_action_link_block,
	"link.unblock": m.audit_action_link_unblock,
	"link.delete": m.audit_action_link_delete,
	// apps:end
	// taskline:start
	"taskline.project.create": m.audit_action_taskline_project_create,
	"taskline.project.update": m.audit_action_taskline_project_update,
	"taskline.project.state": m.audit_action_taskline_project_state,
	"taskline.project.archive": m.audit_action_taskline_project_archive,
	"taskline.project.unarchive": m.audit_action_taskline_project_unarchive,
	"taskline.project.lead": m.audit_action_taskline_project_lead,
	"taskline.project.delete": m.audit_action_taskline_project_delete,
	"taskline.project.export": m.audit_action_taskline_project_export,
	"taskline.project.member": m.audit_action_taskline_project_member,
	"taskline.project.member-remove": m.audit_action_taskline_project_member_remove,
	"taskline.member.add": m.audit_action_taskline_member_add,
	"taskline.member.update": m.audit_action_taskline_member_update,
	"taskline.member.deactivate": m.audit_action_taskline_member_deactivate,
	"taskline.member.reactivate": m.audit_action_taskline_member_reactivate,
	"taskline.invite": m.audit_action_taskline_invite,
	"taskline.invite.resend": m.audit_action_taskline_invite_resend,
	"taskline.invite.revoke": m.audit_action_taskline_invite_revoke,
	"taskline.settings.update": m.audit_action_taskline_settings_update,
	"taskline.workflows.update": m.audit_action_taskline_workflows_update,
	"taskline.label.create": m.audit_action_taskline_label_create,
	"taskline.label.update": m.audit_action_taskline_label_update,
	"taskline.label.delete": m.audit_action_taskline_label_delete,
	"taskline.time.update": m.audit_action_taskline_time_update,
	"taskline.time.delete": m.audit_action_taskline_time_delete,
	"taskline.time.lock": m.audit_action_taskline_time_lock,
	"taskline.field.create": m.audit_action_taskline_field_create,
	"taskline.field.update": m.audit_action_taskline_field_update,
	"taskline.field.delete": m.audit_action_taskline_field_delete,
	"taskline.automation.create": m.audit_action_taskline_automation_create,
	"taskline.automation.update": m.audit_action_taskline_automation_update,
	"taskline.automation.delete": m.audit_action_taskline_automation_delete,
	"taskline.template.create": m.audit_action_taskline_template_create,
	"taskline.template.update": m.audit_action_taskline_template_update,
	"taskline.template.delete": m.audit_action_taskline_template_delete,
	// taskline:end
	// marquee:start
	"marquee.source.create": m.audit_action_marquee_source_create,
	"marquee.source.update": m.audit_action_marquee_source_update,
	"marquee.source.state": m.audit_action_marquee_source_state,
	"marquee.source.reorder": m.audit_action_marquee_source_reorder,
	"marquee.source.order": m.audit_action_marquee_source_order,
	"marquee.source.delete": m.audit_action_marquee_source_delete,
	"marquee.title.block": m.audit_action_marquee_title_block,
	"marquee.title.unblock": m.audit_action_marquee_title_unblock,
	"marquee.report.status": m.audit_action_marquee_report_status,
	"marquee.settings.update": m.audit_action_marquee_settings_update,
	"marquee.playback": m.audit_action_marquee_playback,
	"marquee.ads": m.audit_action_marquee_ads,
	"marquee.cache.purge": m.audit_action_marquee_cache_purge,
	"marquee.billboard.create": m.audit_action_marquee_billboard_create,
	"marquee.billboard.update": m.audit_action_marquee_billboard_update,
	"marquee.billboard.reorder": m.audit_action_marquee_billboard_reorder,
	"marquee.billboard.delete": m.audit_action_marquee_billboard_delete,
	"marquee.collection.create": m.audit_action_marquee_collection_create,
	"marquee.collection.update": m.audit_action_marquee_collection_update,
	"marquee.collection.delete": m.audit_action_marquee_collection_delete,
	"marquee.layout.update": m.audit_action_marquee_layout_update,
	// marquee:end
	// chaal:start
	"chaal.settings.update": m.audit_action_chaal_settings_update,
	"chaal.maintenance": m.audit_action_chaal_maintenance,
	"chaal.cache.purge": m.audit_action_chaal_cache_purge,
	"chaal.connection.revoke": m.audit_action_chaal_connection_revoke,
	"chaal.block.create": m.audit_action_chaal_block_create,
	"chaal.block.delete": m.audit_action_chaal_block_delete,
	"chaal.featured.create": m.audit_action_chaal_featured_create,
	"chaal.featured.update": m.audit_action_chaal_featured_update,
	"chaal.featured.reorder": m.audit_action_chaal_featured_reorder,
	"chaal.featured.delete": m.audit_action_chaal_featured_delete,
	"chaal.home.update": m.audit_action_chaal_home_update,
	"chaal.announcement": m.audit_action_chaal_announcement,
	// chaal:end
	"kharcha.settings.update": m.audit_action_kharcha_settings_update, // @kharcha
	"kharcha.sender.suspend": m.audit_action_kharcha_sender_suspend, // @kharcha
	"kharcha.sender.restore": m.audit_action_kharcha_sender_restore, // @kharcha
	// @new-feature:audit-action-labels
};

export const AUDIT_TARGET_LABELS: Record<AuditTarget, () => string> = {
	role: m.audit_target_role,
	user: m.audit_target_user,
	"test-crud": m.audit_target_test_crud,
	// portfolio:start
	profile: m.audit_target_profile,
	project: m.audit_target_project,
	post: m.audit_target_post,
	experience: m.audit_target_experience,
	skill: m.audit_target_skill,
	"process-step": m.audit_target_process_step,
	testimonial: m.audit_target_testimonial,
	message: m.audit_target_message,
	media: m.audit_target_media,
	// portfolio:end
	link: m.audit_target_link, // @apps
	// taskline:start
	"taskline-project": m.audit_target_taskline_project,
	"taskline-member": m.audit_target_taskline_member,
	"taskline-invitation": m.audit_target_taskline_invitation,
	"taskline-workspace": m.audit_target_taskline_workspace,
	"taskline-label": m.audit_target_taskline_label,
	"taskline-time-entry": m.audit_target_taskline_time_entry,
	"taskline-field": m.audit_target_taskline_field,
	"taskline-automation": m.audit_target_taskline_automation,
	"taskline-template": m.audit_target_taskline_template,
	// taskline:end
	// marquee:start
	"marquee-source": m.audit_target_marquee_source,
	"marquee-title": m.audit_target_marquee_title,
	"marquee-report": m.audit_target_marquee_report,
	"marquee-settings": m.audit_target_marquee_settings,
	"marquee-billboard": m.audit_target_marquee_billboard,
	"marquee-collection": m.audit_target_marquee_collection,
	"marquee-layout": m.audit_target_marquee_layout,
	// marquee:end
	// chaal:start
	"chaal-settings": m.audit_target_chaal_settings,
	"chaal-connection": m.audit_target_chaal_connection,
	"chaal-block": m.audit_target_chaal_block,
	"chaal-featured": m.audit_target_chaal_featured,
	"chaal-home": m.audit_target_chaal_home,
	// chaal:end
	"kharcha-settings": m.audit_target_kharcha_settings, // @kharcha
	// @new-feature:audit-target-labels
};

/** The summarized fields' names (before/after keys the services write). Unknown keys show as-is. */
export const AUDIT_FIELD_LABELS: Readonly<Record<string, () => string>> = {
	name: m.audit_field_name,
	description: m.audit_field_description,
	permissions: m.audit_field_permissions,
	admin: m.audit_field_admin,
	roles: m.audit_field_roles,
	banned: m.audit_field_banned,
	sessions: m.audit_field_sessions,
	email: m.audit_field_email,
	language: m.audit_field_language,
	status: m.audit_field_status,
	title: m.audit_field_title,
	slug: m.audit_field_slug,
	summary: m.audit_field_summary,
	price: m.audit_field_price,
	phone: m.audit_field_phone,
	tags: m.audit_field_tags,
	// portfolio:start
	year: m.audit_field_year,
	featured: m.audit_field_featured,
	disciplines: m.audit_field_disciplines,
	stack: m.audit_field_stack,
	availability: m.audit_field_availability,
	label: m.audit_field_label,
	alt: m.audit_field_alt,
	altNe: m.audit_field_alt_ne,
	moved: m.audit_field_moved,
	// portfolio:end
	target: m.audit_field_target, // @apps
	// taskline:start
	key: m.audit_field_key,
	visibility: m.audit_field_visibility,
	color: m.audit_field_color,
	startOn: m.audit_field_start_on,
	targetOn: m.audit_field_target_on,
	health: m.audit_field_health,
	leadId: m.audit_field_lead_id,
	lead: m.audit_field_lead,
	member: m.audit_field_member,
	role: m.audit_field_role,
	capacityMinutesWeek: m.audit_field_capacity_minutes_week,
	reassigned: m.audit_field_reassigned,
	reassignTo: m.audit_field_reassign_to,
	project: m.audit_field_project,
	format: m.audit_field_format,
	tasks: m.audit_field_tasks,
	taskTypes: m.audit_field_task_types,
	onDay: m.audit_field_on_day,
	minutes: m.audit_field_minutes,
	note: m.audit_field_note,
	billable: m.audit_field_billable,
	lockOn: m.audit_field_lock_on,
	// taskline:end
};
