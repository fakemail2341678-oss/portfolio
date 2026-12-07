import { useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useState } from "react";
import { ConfirmProvider } from "@/components/dialogs/confirm";
import { ShortcutsDialog } from "@/components/dialogs/shortcuts-dialog";
import { NavigationProgress } from "@/components/layout/navigation-progress";
import { Topbar } from "@/components/navigation/topbar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { ADMIN_SIGNED_OUT_TO } from "@/features/admin/constants";
import { useShellShortcuts } from "@/hooks/use-shortcuts";
import { useSidebar } from "@/lib/stores/use-stores";
import { AdminPalette } from "./admin-palette";
import { AdminSidebar } from "./admin-sidebar";

/**
 * The admin area's frame (Graphite, decision 0164): the sidebar, the topbar and the
 * command palette around the page, the shortcuts dialog (the key map's shell keys,
 * decision 0311), and the confirm dialog pages ask through (`useConfirm`). The page
 * renders its own <main> (Page).
 *
 * The sidebar's open state is the `sidebar` preference (a cookie the server reads),
 * not shadcn's own cookie, so SSR renders it expanded or collapsed as the user left it.
 */
export function AdminShell({ children }: { children: ReactNode }) {
	const { collapsed, setCollapsed } = useSidebar();
	const [commandOpen, setCommandOpen] = useState(false);
	const [shortcutsOpen, setShortcutsOpen] = useState(false);
	const navigate = useNavigate();
	useShellShortcuts({
		palette: () => setCommandOpen((open) => !open),
		help: () => setShortcutsOpen(true),
		home: () => void navigate({ to: "/admin" }),
	});
	return (
		<ConfirmProvider>
			<SidebarProvider open={!collapsed} onOpenChange={(open) => setCollapsed(!open)} className="min-h-0 flex-1">
				<AdminSidebar />
				<SidebarInset className="min-w-0">
					<NavigationProgress />
					<Topbar onOpenCommandMenu={() => setCommandOpen(true)} signedOutTo={ADMIN_SIGNED_OUT_TO} />
					{children}
				</SidebarInset>
				<AdminPalette open={commandOpen} onOpenChange={setCommandOpen} />
				<ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
			</SidebarProvider>
		</ConfirmProvider>
	);
}
