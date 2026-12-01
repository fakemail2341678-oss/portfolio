import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, type LinkOptions, useLocation, useNavigate, useParams } from "@tanstack/react-router";
import {
	BellIcon,
	ChartPieIcon,
	FileUpIcon,
	HouseIcon,
	type LucideIcon,
	PlusIcon,
	SearchIcon,
	UserIcon,
	UserPlusIcon,
	UsersIcon,
	WalletIcon,
} from "lucide-react";
import { lazy, type ReactNode, Suspense, useEffect, useRef, useState } from "react";
import { ConfirmProvider } from "@/components/dialogs/confirm";
import { NavigationProgress } from "@/components/layout/navigation-progress";
import { useRevRefresh } from "@/hooks/use-rev-refresh";
import { useSession } from "@/hooks/use-session";
import { useActionShortcuts, useShellShortcuts } from "@/hooks/use-shortcuts";
import { GUEST_LIFETIME_DAYS } from "@/lib/guests";
import { formatNumber } from "@/lib/i18n/intl";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import type { ReturnedExpense } from "../../expenses/components/expense-dialog";
import { KharchaMark, KharchaWordmark } from "../../kit/components/kharcha-mark";
import { KHARCHA_NAME } from "../../lib/brand";
import { refreshKharcha } from "../../lib/refresh";
import { kharchaLinks } from "../../links";
import { kharchaMeQueryOptions, kharchaRevQueryOptions } from "../../queries";
import type { ReturnedPayment } from "../../settle/components/settle-dialog";
import {
	type CreateAction,
	type ExpenseStart,
	InKharchaShell,
	type KharchaActions,
	KharchaActionsContext,
	type SettleStart,
	useKharchaUserId,
} from "../hooks/use-kharcha-actions";
import type { ReturnedReceipts } from "./create-dialog";
import { CreateMenu } from "./create-menu";
import { KharchaPalette } from "./kharcha-palette";
import { KharchaUserMenu } from "./kharcha-user-menu";
import { KharchaShortcutsDialog } from "./shortcuts-dialog";

const CreateDialog = lazy(() => import("./create-dialog"));
const ExpenseDialog = lazy(() => import("../../expenses/components/expense-dialog"));
const SettleDialog = lazy(() => import("../../settle/components/settle-dialog"));

/** The shell's open dialog: one of the + menu's, the expense dialog or the settle-up dialog with what it starts from. */
type ShellDialog =
	| { action: Exclude<CreateAction, "expense" | "split" | "settle">; returned?: ReturnedReceipts }
	| ({ action: "expense"; returned?: ReturnedExpense } & ExpenseStart)
	| { action: "settle"; start: SettleStart; returned?: ReturnedPayment };

type NavItem = {
	key: string;
	label: () => string;
	icon: LucideIcon;
	link: () => LinkOptions;
	/** A page with tabs of its own (Insights): current on any of them, by the start of its path. */
	section?: string;
};

/** The rail's and the tabs' pages (PLAN 14.5 "UX"): each arrived with its route (Insights in 94). */
const NAV: ReadonlyArray<NavItem> = [
	{ key: "home", label: () => m.kharcha_nav_home(), icon: HouseIcon, link: () => kharchaLinks.home() },
	{ key: "spend", label: () => m.kharcha_nav_spend(), icon: WalletIcon, link: () => kharchaLinks.spend() },
	{
		key: "insights",
		label: () => m.kharcha_nav_insights(),
		icon: ChartPieIcon,
		link: () => kharchaLinks.insights("overview"),
		section: "/app/kharcha/insights/",
	},
	{ key: "people", label: () => m.kharcha_nav_people(), icon: UsersIcon, link: () => kharchaLinks.people() },
];

/** Whether a page of the nav is the current one: the router's own match, or (with tabs) its section. */
function useSectionCurrent(): (item: NavItem) => boolean {
	const pathname = useLocation({ select: (location) => location.pathname });
	return (item) => Boolean(item.section && pathname.includes(item.section));
}

/**
 * Kharcha's frame (PLAN 14.5 "UX", decision 0282): on a laptop the red bookcloth rail
 * (the mark, the pages, search, and the caller's plate at its foot); on a phone the red
 * top bar, bottom tabs and the floating +. Around the page: the guest banner, the confirm
 * dialog pages ask through, the palette, the shortcuts and the + menu's dialogs. It polls
 * the caller's `rev` and refetches their pages when it moves. The page renders its own <main>.
 */
export function KharchaShell({ children }: { children: ReactNode }) {
	const session = useSession();
	const userId = useKharchaUserId();
	const { data: me } = useQuery({ ...kharchaMeQueryOptions(userId), enabled: Boolean(session) });
	const [paletteOpen, setPaletteOpen] = useState(false);
	const [shortcutsOpen, setShortcutsOpen] = useState(false);
	const [dialog, setDialog] = useState<ShellDialog | null>(null);
	// A save refused after its dialog closed opens it again, but never over another the caller has open:
	// it waits for that one to close.
	const [waiting, setWaiting] = useState<ShellDialog[]>([]);
	const open = useRef(dialog);
	open.current = dialog;
	const giveBack = (returned: ShellDialog) => {
		if (open.current === null) setDialog(returned);
		else setWaiting((list) => [...list, returned]);
	};
	const [next, ...later] = waiting;
	if (dialog === null && next) {
		setDialog(next);
		setWaiting(later);
	}
	const unread = useFreshness(session ? userId : "");
	const actions: KharchaActions = {
		openPalette: () => setPaletteOpen(true),
		openShortcuts: () => setShortcutsOpen(true),
		create: (action) =>
			setDialog(
				action === "split"
					? { action: "expense", split: true }
					: action === "expense"
						? { action: "expense" }
						: action === "settle"
							? { action: "settle", start: {} }
							: { action },
			),
		addExpense: (start = {}) => setDialog({ action: "expense", ...start }),
		editExpense: (expense) => setDialog({ action: "expense", expense }),
		settleUp: (start = {}) => setDialog({ action: "settle", start }),
	};
	const navigate = useNavigate();
	useShellShortcuts({
		palette: () => setPaletteOpen((open) => !open),
		help: () => setShortcutsOpen(true),
		home: () => void navigate(kharchaLinks.home()),
		go: [
			{ keys: ["G", "S"], name: m.kharcha_nav_spend(), run: () => void navigate(kharchaLinks.spend()) },
			{ keys: ["G", "P"], name: m.kharcha_nav_people(), run: () => void navigate(kharchaLinks.people()) },
			// Every page of the rail by keys (Task 115a's walkthrough).
			{ keys: ["G", "I"], name: m.kharcha_nav_insights(), run: () => void navigate(kharchaLinks.insights("overview")) },
			{ keys: ["G", "U"], name: m.kharcha_nav_updates(), run: () => void navigate(kharchaLinks.updates()) },
		],
	});
	// Create, from anywhere in Kharcha: a new expense (the key map's C, decision 0311), in the
	// group or with the friend whose page is open, as the page's own Add expense (Task 115a).
	const { groupId, personId } = useParams({ strict: false });
	useActionShortcuts(
		{
			create: {
				run: () => actions.addExpense(groupId ? { groupId } : personId ? { with: [personId] } : {}),
				name: m.kharcha_shortcut_new_expense(),
			},
		},
		{ group: m.shortcuts_group_general() },
	);
	const dragging = useDropReceipts((files) => actions.addExpense({ files }), Boolean(me) && dialog === null);
	const guest = session?.isAnonymous === true;
	return (
		<KharchaActionsContext value={actions}>
			<ConfirmProvider>
				<div
					className="flex min-h-dvh flex-1 bg-kh-ground text-kh-ink [&:has([data-kh-own-bar])_[data-kh-fab]]:hidden"
					data-testid="kharcha-shell"
				>
					<NavigationProgress />
					<Rail person={me?.person} onSearch={actions.openPalette} unread={unread} />
					{/* A page with its own top bar (a thread's, decision 0330) hides the wordmark bar, by CSS alone. */}
					<div className="flex min-w-0 flex-1 flex-col pb-16 md:pb-0 [&:has([data-kh-own-bar])>[data-kh-bar]]:hidden">
						<PhoneBar person={me?.person} onSearch={actions.openPalette} unread={unread} />
						{guest ? <GuestBanner /> : null}
						<InKharchaShell value>{children}</InKharchaShell>
					</div>
					<PhoneTabs guest={guest} />
					<div className="fixed end-4 bottom-20 z-30 md:hidden print:hidden" data-kh-fab>
						<CreateMenu side="top">
							<button
								type="button"
								className="kh-ease grid size-14 place-items-center rounded-xl bg-kh-act text-kh-on-act shadow-[0_2px_4px_rgb(0_0_0/0.2),0_10px_24px_rgb(0_0_0/0.22)] outline-none hover:brightness-110 focus-visible:ring-[3px] focus-visible:ring-kh-thread"
								data-testid="kharcha-fab"
							>
								<PlusIcon className="size-6" aria-hidden />
								<span className="sr-only">{m.kharcha_create_label()}</span>
							</button>
						</CreateMenu>
					</div>
				</div>
				<KharchaPalette
					open={paletteOpen}
					onOpenChange={setPaletteOpen}
					onOpenShortcuts={actions.openShortcuts}
					onCreate={actions.create}
				/>
				<KharchaShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
				{dialog && me ? (
					<Suspense fallback={null}>
						{dialog.action === "expense" ? (
							<ExpenseDialog
								me={me}
								userId={userId}
								onClose={() => setDialog(null)}
								{...(dialog.expense ? { expense: dialog.expense } : {})}
								{...(dialog.draft ? { draft: dialog.draft } : {})}
								{...(dialog.files ? { files: dialog.files } : {})}
								{...(dialog.groupId ? { groupId: dialog.groupId } : {})}
								{...(dialog.with ? { with: dialog.with } : {})}
								{...(dialog.split ? { split: true } : {})}
								{...(dialog.returned ? { returned: dialog.returned } : {})}
								onReturned={(returned) => giveBack({ ...dialog, returned })}
							/>
						) : dialog.action === "settle" ? (
							<SettleDialog
								me={me}
								userId={userId}
								start={dialog.start}
								onClose={() => setDialog(null)}
								{...(dialog.returned ? { returned: dialog.returned } : {})}
								onReturned={(returned) => giveBack({ ...dialog, returned })}
							/>
						) : (
							<CreateDialog
								action={dialog.action}
								me={me}
								userId={userId}
								onClose={() => setDialog(null)}
								{...(dialog.returned ? { returned: dialog.returned } : {})}
								onReturned={(returned) => giveBack({ ...dialog, returned })}
							/>
						)}
					</Suspense>
				) : null}
				{dragging ? (
					<div
						className="pointer-events-none fixed inset-3 z-50 grid place-items-center rounded-xl border-2 border-kh-act border-dashed bg-kh-page/90"
						aria-hidden
						data-testid="kharcha-drop"
					>
						<p className="flex items-center gap-2 font-semibold text-kh-mark">
							<FileUpIcon className="size-5" />
							{m.kharcha_drop_receipt()}
						</p>
					</div>
				) : null}
			</ConfirmProvider>
		</KharchaActionsContext>
	);
}

/** Whether a drag holds files (not text or a link dragged within the page). */
const hasFiles = (event: DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes("Files");

/**
 * Drop a receipt anywhere (PLAN 14.5 "Receipts"): files dragged over any page show where to
 * drop them, and dropping starts an expense with them. Off while a dialog is open (its own
 * fields take files) or before the caller is known.
 */
function useDropReceipts(onFiles: (files: File[]) => void, enabled: boolean): boolean {
	const [dragging, setDragging] = useState(false);
	const latest = useRef(onFiles);
	latest.current = onFiles;
	useEffect(() => {
		if (!enabled) return;
		let depth = 0;
		const enter = (event: DragEvent) => {
			if (!hasFiles(event)) return;
			depth++;
			setDragging(true);
		};
		const leave = (event: DragEvent) => {
			if (!hasFiles(event)) return;
			depth = Math.max(0, depth - 1);
			if (depth === 0) setDragging(false);
		};
		const over = (event: DragEvent) => {
			if (hasFiles(event)) event.preventDefault();
		};
		const drop = (event: DragEvent) => {
			if (!hasFiles(event)) return;
			event.preventDefault();
			depth = 0;
			setDragging(false);
			const files = Array.from(event.dataTransfer?.files ?? []);
			if (files.length > 0) latest.current(files);
		};
		window.addEventListener("dragenter", enter);
		window.addEventListener("dragleave", leave);
		window.addEventListener("dragover", over);
		window.addEventListener("drop", drop);
		return () => {
			window.removeEventListener("dragenter", enter);
			window.removeEventListener("dragleave", leave);
			window.removeEventListener("dragover", over);
			window.removeEventListener("drop", drop);
			setDragging(false);
		};
	}, [enabled]);
	return dragging;
}

/**
 * Freshness (PLAN 14.5): the `rev` query polls every 15 s while the page is visible and on
 * focus; when it moved since the last read, everything the caller's pages show refetches
 * (the core's `useRevRefresh`, 0313). The same answer carries the bell's unread count (Task 92),
 * which it returns.
 */
function useFreshness(userId: string): number {
	const queryClient = useQueryClient();
	const { data: pulse } = useQuery({ ...kharchaRevQueryOptions(userId), enabled: Boolean(userId) });
	// Several moves in a second (a friend adds expenses one after another) reload the pages once or twice.
	useRevRefresh(pulse?.rev, () => refreshKharcha(queryClient, userId));
	return pulse?.unread ?? 0;
}

/** "Updates", with how many are unread: a link to Home's Updates (Task 92). */
function Bell({ unread, className, place }: { unread: number; className: string; place: "rail" | "bar" }) {
	return (
		<Link {...kharchaLinks.updates()} className={cn("relative", className)} data-testid={`kharcha-bell-${place}`}>
			<BellIcon className="size-5" aria-hidden />
			{place === "rail" ? m.kharcha_nav_updates() : <span className="sr-only">{m.kharcha_nav_updates()}</span>}
			{unread > 0 ? (
				<>
					<span className="sr-only">{` ${m.kharcha_bell_unread({ count: formatNumber(unread) })}`}</span>
					<span
						className={cn(
							"kh-figures absolute grid h-4 min-w-4 place-items-center rounded-full bg-kh-thread px-1 font-semibold text-[0.625rem] text-kh-cloth-deep leading-none",
							place === "rail" ? "start-[calc(50%+0.25rem)] top-1" : "end-1.5 top-1.5",
						)}
						aria-hidden
						data-testid="kharcha-bell-count"
					>
						{unread > 99 ? `${formatNumber(99)}+` : formatNumber(unread)}
					</span>
				</>
			) : null}
		</Link>
	);
}

const railItem =
	"kh-ease flex w-13 flex-col items-center gap-1 rounded-md px-0.5 pt-2 pb-1.5 text-center font-medium text-[0.6875rem] leading-tight outline-none focus-visible:ring-[3px] focus-visible:ring-kh-thread";

/** The laptop's rail: red bookcloth edged with the yellow thread (decision 0281). */
function Rail({
	person,
	onSearch,
	unread,
}: {
	person: Parameters<typeof KharchaUserMenu>[0]["person"];
	onSearch: () => void;
	unread: number;
}) {
	const inSection = useSectionCurrent();
	return (
		<nav
			aria-label={m.kharcha_nav_label()}
			className="sticky top-0 hidden h-dvh w-16 shrink-0 flex-col items-center gap-1 bg-kh-cloth pt-4 pb-3 text-kh-cloth-muted shadow-[inset_-2px_0_0_var(--kh-thread)] md:flex print:hidden"
			data-testid="kharcha-rail"
		>
			<Link
				{...kharchaLinks.home()}
				className="mb-4 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-kh-thread"
			>
				<KharchaMark className="shadow-none" />
				<span className="sr-only">{KHARCHA_NAME}</span>
			</Link>
			{NAV.map((item) => (
				<Link
					key={item.key}
					{...item.link()}
					className={cn(
						railItem,
						"hover:bg-kh-cloth-deep/70 hover:text-kh-on-cloth",
						inSection(item) && "bg-kh-cloth-deep text-kh-on-cloth [&>svg]:text-kh-thread",
					)}
					aria-current={inSection(item) ? "page" : undefined}
					activeProps={{
						className: "bg-kh-cloth-deep text-kh-on-cloth [&>svg]:text-kh-thread",
						"aria-current": "page",
					}}
				>
					<item.icon className="size-5" aria-hidden />
					{item.label()}
				</Link>
			))}
			<Bell unread={unread} place="rail" className={cn(railItem, "hover:bg-kh-cloth-deep/70 hover:text-kh-on-cloth")} />
			<button
				type="button"
				onClick={onSearch}
				className={cn(railItem, "hover:bg-kh-cloth-deep/70 hover:text-kh-on-cloth")}
				aria-keyshortcuts="Control+K Meta+K"
				data-testid="open-command-menu"
			>
				<SearchIcon className="size-5" aria-hidden />
				{m.kharcha_nav_search()}
			</button>
			<div className="flex-1" />
			<KharchaUserMenu person={person} place="rail" />
		</nav>
	);
}

/** The phone's top bar: the wordmark on the cloth, search and the caller's plate. */
function PhoneBar({
	person,
	onSearch,
	unread,
}: {
	person: Parameters<typeof KharchaUserMenu>[0]["person"];
	onSearch: () => void;
	unread: number;
}) {
	return (
		<header
			className="sticky top-0 z-20 flex h-13 shrink-0 items-center gap-1 bg-kh-cloth ps-3.5 pe-1.5 text-kh-on-cloth shadow-[inset_0_-2px_0_var(--kh-thread)] md:hidden print:hidden"
			data-kh-bar
			data-testid="kharcha-bar"
		>
			<Link
				{...kharchaLinks.home()}
				className="me-auto rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-kh-thread"
			>
				<KharchaWordmark onCloth className="text-[1.0625rem]" />
			</Link>
			<Bell
				unread={unread}
				place="bar"
				className="kh-ease grid size-11 place-items-center rounded-md outline-none hover:bg-kh-cloth-deep/70 focus-visible:ring-[3px] focus-visible:ring-kh-thread"
			/>
			<button
				type="button"
				onClick={onSearch}
				className="kh-ease grid size-11 place-items-center rounded-md outline-none hover:bg-kh-cloth-deep/70 focus-visible:ring-[3px] focus-visible:ring-kh-thread"
				aria-keyshortcuts="Control+K Meta+K"
			>
				<SearchIcon className="size-5" aria-hidden />
				<span className="sr-only">{m.command_open()}</span>
			</button>
			<KharchaUserMenu person={person} place="bar" />
		</header>
	);
}

/** The phone's bottom tabs: the pages, and the account (a guest's is sign-up). */
function PhoneTabs({ guest }: { guest: boolean }) {
	const location = useLocation();
	const inSection = useSectionCurrent();
	const tab =
		"kh-ease flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-md text-[0.6875rem] outline-none focus-visible:ring-[3px] focus-visible:ring-ring";
	return (
		<nav
			aria-label={m.kharcha_tabs_label()}
			className="fixed inset-x-0 bottom-0 z-30 grid h-16 auto-cols-fr grid-flow-col items-center border-kh-hair border-t bg-kh-page px-2 text-kh-muted md:hidden print:hidden"
			data-testid="kharcha-tabs"
		>
			{NAV.map((item) => (
				<Link
					key={item.key}
					{...item.link()}
					className={cn(tab, inSection(item) && "font-semibold text-kh-mark")}
					aria-current={inSection(item) ? "page" : undefined}
					activeProps={{ className: "font-semibold text-kh-mark", "aria-current": "page" }}
				>
					<item.icon className="size-5" aria-hidden />
					{item.label()}
				</Link>
			))}
			{guest ? (
				<Link {...kharchaLinks.signUp(location.href)} className={tab}>
					<UserPlusIcon className="size-5" aria-hidden />
					{m.kharcha_tab_sign_up()}
				</Link>
			) : (
				<Link
					{...kharchaLinks.account()}
					className={tab}
					activeProps={{ className: "font-semibold text-kh-mark", "aria-current": "page" }}
				>
					<UserIcon className="size-5" aria-hidden />
					{m.nav_account()}
				</Link>
			)}
		</nav>
	);
}

/** Shown to a guest (decision 0185) on every page: how long the sample lives, and how to keep it. */
function GuestBanner() {
	const location = useLocation();
	return (
		<aside
			aria-label={m.guest_banner_label()}
			className="border-kh-hair border-b bg-kh-page print:hidden"
			data-testid="guest-banner"
		>
			<p className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-caption sm:px-8">
				<span>{m.kharcha_guest_banner({ days: formatNumber(GUEST_LIFETIME_DAYS) })}</span>
				<Link {...kharchaLinks.signUp(location.href)} className="font-medium text-kh-mark underline underline-offset-4">
					{m.kharcha_guest_banner_action()}
				</Link>
			</p>
		</aside>
	);
}
