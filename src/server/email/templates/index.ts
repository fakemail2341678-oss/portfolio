import type { ReactElement } from "react";
import { formatNumber } from "@/lib/i18n/intl"; // @taskline
import { m } from "@/paraglide/messages";
import {
	AccountDeleted,
	type AccountDeletedProps,
	ContactMessage, // @portfolio
	type ContactMessageProps, // @portfolio
	DeleteAccount,
	type DeleteAccountProps,
	EmailChanged,
	type EmailChangedProps,
	Invite,
	type InviteProps,
	OtpCode,
	type OtpCodeProps,
	PasswordReset,
	type PasswordResetProps,
	SecurityNotice,
	type SecurityNoticeProps,
	VerifyEmail,
	type VerifyEmailProps,
	Welcome,
	type WelcomeProps,
} from "./emails";
import * as kharcha from "./kharcha-emails"; // @kharcha
import type { EmailBaseProps } from "./layout";
import * as marquee from "./marquee-emails"; // @marquee
import * as taskline from "./taskline-emails"; // @taskline

/** Full props per template (including locale and siteName). */
export interface EmailPropsMap {
	"verify-email": VerifyEmailProps;
	"otp-code": OtpCodeProps;
	"password-reset": PasswordResetProps;
	"email-changed": EmailChangedProps;
	welcome: WelcomeProps;
	invite: InviteProps;
	"delete-account": DeleteAccountProps;
	"account-deleted": AccountDeletedProps;
	"security-notice": SecurityNoticeProps;
	"contact-message": ContactMessageProps; // @portfolio
	"taskline-invite": taskline.TeamInviteProps; // @taskline
	"taskline-notification": taskline.TaskNotificationProps; // @taskline
	"taskline-digest": taskline.DailyDigestProps; // @taskline
	"marquee-digest": marquee.EpisodeDigestProps; // @marquee
	"kharcha-invite": kharcha.KharchaInviteProps; // @kharcha
	"kharcha-reminder": kharcha.KharchaReminderProps; // @kharcha
	"kharcha-notification": kharcha.KharchaNotificationProps; // @kharcha
	"kharcha-digest": kharcha.KharchaDigestProps; // @kharcha
}

export type EmailTemplateId = keyof EmailPropsMap;

/** What callers pass: everything except the shared locale/siteName. */
export type EmailTemplateData<K extends EmailTemplateId> = Omit<EmailPropsMap[K], keyof EmailBaseProps>;

export type EmailTemplate<P extends EmailBaseProps> = {
	component: (props: P) => ReactElement;
	subject: (props: P) => string;
	/** Sample data for the dev preview and tests. */
	sample: Omit<P, keyof EmailBaseProps>;
};

// A mapped type keeps each template's props correlated with its id, so callers of
// renderEmail(id, data) / sendEmail() must pass exactly that template's data.
type EmailRegistry = { [K in EmailTemplateId]: EmailTemplate<EmailPropsMap[K]> };

export const emailTemplates: EmailRegistry = {
	"verify-email": {
		component: VerifyEmail,
		subject: ({ locale, siteName }) => m.email_verify_subject({ site: siteName }, { locale }),
		sample: { name: "Sita Sharma", url: "https://example.com/verify?token=sample", expiresInMinutes: 60 },
	},
	"otp-code": {
		component: OtpCode,
		subject: ({ locale, siteName }) => m.email_otp_subject({ site: siteName }, { locale }),
		sample: { name: "Sita Sharma", code: "482913", expiresInMinutes: 5 },
	},
	"password-reset": {
		component: PasswordReset,
		subject: ({ locale, siteName }) => m.email_reset_subject({ site: siteName }, { locale }),
		sample: { name: "Sita Sharma", url: "https://example.com/reset?token=sample", expiresInMinutes: 30 },
	},
	"email-changed": {
		component: EmailChanged,
		subject: ({ locale, siteName }) => m.email_changed_subject({ site: siteName }, { locale }),
		sample: { name: "Sita Sharma", newEmail: "sita.new@example.com", url: "https://example.com/account" },
	},
	welcome: {
		component: Welcome,
		subject: ({ locale, siteName }) => m.email_welcome_subject({ site: siteName }, { locale }),
		sample: { name: "Sita Sharma", url: "https://example.com/account" },
	},
	invite: {
		component: Invite,
		subject: ({ locale, siteName }) => m.email_invite_subject({ site: siteName }, { locale }),
		sample: {
			name: "Sita Sharma",
			inviter: "Ram Thapa",
			url: "https://example.com/reset-password?token=sample&invite=1",
			expiresInDays: 3,
		},
	},
	"delete-account": {
		component: DeleteAccount,
		subject: ({ locale, siteName }) => m.email_delete_subject({ site: siteName }, { locale }),
		sample: { name: "Sita Sharma", url: "https://example.com/account/delete?token=sample", expiresInMinutes: 60 },
	},
	"account-deleted": {
		component: AccountDeleted,
		subject: ({ locale, siteName }) => m.email_deleted_subject({ site: siteName }, { locale }),
		sample: { name: "Sita Sharma" },
	},
	"security-notice": {
		component: SecurityNotice,
		subject: ({ locale, siteName }) => m.email_notice_subject({ site: siteName }, { locale }),
		sample: { name: "Sita Sharma", kind: "two-factor-enabled", url: "https://example.com/account" },
	},
	// portfolio:start
	"contact-message": {
		component: ContactMessage,
		subject: ({ locale, siteName, name }) => m.email_contact_subject({ name, site: siteName }, { locale }),
		sample: {
			name: "Sita Sharma",
			email: "sita@example.com",
			message: "Namaste! We are planning a bilingual booking site for our trekking agency.\n\nCould we talk next week?",
			url: "https://example.com/admin/portfolio/messages",
		},
	},
	// portfolio:end
	// taskline:start
	"taskline-invite": {
		component: taskline.TeamInvite,
		subject: ({ locale, siteName, team }) => m.email_team_invite_subject({ team, site: siteName }, { locale }),
		sample: {
			inviter: "Ram Thapa",
			team: "Himal Studio",
			project: "Website relaunch",
			url: "https://example.com/app/taskline/sign-up?redirect=%2Fapp%2Ftaskline%2Fteam%2Fp%2FWEB",
			expiresInDays: 7,
		},
	},
	"taskline-notification": {
		component: taskline.TaskNotification,
		subject: ({ locale, siteName, heading }) => m.email_taskline_task_subject({ heading, site: siteName }, { locale }),
		sample: {
			heading: "WEB-12 · Write the launch announcement",
			items: ["Asha Gurung assigned you WEB-12", "Asha Gurung mentioned you on WEB-12"],
			excerpt: "@Sita could you take this one? The draft is in the shared folder.",
			url: "https://example.com/app/taskline/team/t/WEB-12",
			settingsUrl: "https://example.com/app/taskline/settings",
		},
	},
	"taskline-digest": {
		component: taskline.DailyDigest,
		subject: ({ locale, siteName, items, more }) =>
			m.email_taskline_digest_subject(
				{ count: formatNumber(items.length + more, {}, locale), site: siteName },
				{ locale },
			),
		sample: {
			name: "Sita Sharma",
			items: [
				{
					id: "n1",
					text: "WEB-7 is due tomorrow",
					title: "Fix the header on phones",
					url: "https://example.com/app/taskline/team/t/WEB-7",
				},
				{
					id: "n2",
					text: "Bikash Rai commented on WEB-3",
					title: "Choose the fonts",
					url: "https://example.com/app/taskline/team/t/WEB-3",
				},
			],
			more: 0,
			url: "https://example.com/app/taskline/inbox",
			settingsUrl: "https://example.com/app/taskline/settings",
		},
	},
	// taskline:end
	// marquee:start
	"marquee-digest": {
		component: marquee.EpisodeDigest,
		subject: marquee.episodeDigestSubject,
		sample: {
			name: "Sita Sharma",
			items: [
				{
					id: "n1",
					title: "The Long Monsoon",
					episodes: "S2 · E5",
					url: "https://example.com/app/marquee/watch/series/1-the-long-monsoon?s=2&e=5",
				},
				{
					id: "n2",
					title: "Paper Lanterns",
					episodes: "S1 · E1–8",
					url: "https://example.com/app/marquee/watch/series/2-paper-lanterns?s=1&e=1",
				},
			],
			more: 0,
			url: "https://example.com/app/marquee/schedule",
			settingsUrl: "https://example.com/app/marquee/profiles",
		},
	},
	// marquee:end
	// kharcha:start
	"kharcha-invite": {
		component: kharcha.KharchaInvite,
		subject: ({ locale, siteName, inviter }) => m.email_kharcha_invite_subject({ inviter, site: siteName }, { locale }),
		sample: {
			inviter: "Asha Gurung",
			group: "Pokhara trip",
			url: "https://example.com/app/kharcha/join/Zk3pQ9xR2mT7vB4nL8sW1yC6hJ0dF5gA",
			expiresInDays: 14,
		},
	},
	"kharcha-reminder": {
		component: kharcha.KharchaReminder,
		subject: ({ locale, siteName, sender }) => m.email_kharcha_reminder_subject({ sender, site: siteName }, { locale }),
		sample: {
			sender: "Asha Gurung",
			amounts: [
				{ currency: "NPR", amountMinor: 186_667 },
				{ currency: "USD", amountMinor: 1_250 },
			],
			payNote: "eSewa 9801234567",
			url: "https://example.com/app/kharcha/f/3f1c2a9e-8b7d-4c6e-9a5f-1d2e3c4b5a69",
			unsubscribeUrl:
				"https://example.com/api/kharcha/unsubscribe?p=3f1c2a9e-8b7d-4c6e-9a5f-1d2e3c4b5a69&t=sample&l=en",
		},
	},
	"kharcha-notification": {
		component: kharcha.KharchaNotification,
		subject: ({ locale, siteName, heading }) =>
			m.email_kharcha_notification_subject({ heading, site: siteName }, { locale }),
		sample: {
			heading: "Pokhara trip",
			items: ["Asha Gurung mentioned you", "Asha Gurung added Boat on Phewa"],
			excerpt: "@Sita Thapa the boat was NPR 1,800 for the four of us. I paid.",
			url: "https://example.com/app/kharcha/g/3f1c2a9e-8b7d-4c6e-9a5f-1d2e3c4b5a69",
			settingsUrl: "https://example.com/app/kharcha/settings/notifications",
		},
	},
	"kharcha-digest": {
		component: kharcha.KharchaDigest,
		subject: kharcha.digestSubject,
		sample: {
			name: "Sita Thapa",
			items: [
				{
					id: "n1",
					text: "Asha Gurung added Boat on Phewa",
					url: "https://example.com/app/kharcha/e/3f1c2a9e-8b7d-4c6e-9a5f-1d2e3c4b5a69",
				},
				{
					id: "n2",
					text: "Bikash Rai commented in Pokhara trip",
					url: "https://example.com/app/kharcha/g/3f1c2a9e-8b7d-4c6e-9a5f-1d2e3c4b5a69",
				},
			],
			more: 0,
			url: "https://example.com/app/kharcha/home",
			settingsUrl: "https://example.com/app/kharcha/settings/notifications",
		},
	},
	// kharcha:end
};

export const EMAIL_TEMPLATE_IDS = Object.keys(emailTemplates) as EmailTemplateId[];
