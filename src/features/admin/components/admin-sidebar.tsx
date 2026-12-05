import { Link, linkOptions, useRouterState } from "@tanstack/react-router";
import { ChevronDownIcon, LayoutDashboardIcon } from "lucide-react";
import { useState } from "react";
import { BrandMark } from "@/components/brand/brand";
import { UserMenu } from "@/components/navigation/user-menu";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupContent,
	SidebarGroupLabel,
	SidebarHeader,
	SidebarMenu,
	SidebarMenuAction,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarMenuSub,
	SidebarMenuSubButton,
	SidebarMenuSubItem,
	SidebarRail,
	useSidebar,
} from "@/components/ui/sidebar";
import { ADMIN_SIGNED_OUT_TO } from "@/features/admin/constants";
import {
	ADMIN_GROUP_LABELS,
	ADMIN_GROUPS,
	ADMIN_PRODUCT_ICONS,
	type AdminGroup,
	type AdminSection,
	permittedSections,
} from "@/features/admin/lib/sections";
import { usePermissions } from "@/hooks/use-can";
import { clientEnv } from "@/lib/env/client";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";

type NavItem = Omit<Pick<AdminSection, "to" | "activeOptions" | "label" | "icon">, "to"> & {
	to: AdminSection["to"] | "/admin";
};

const DASHBOARD = {
	...linkOptions({ to: "/admin", activeOptions: { exact: true } }),
	label: m.admin_nav_dashboard,
	icon: LayoutDashboardIcon,
} satisfies NavItem;

/** Whether `pathname` is `section`'s page or one under it. */
const isWithin = (pathname: string, section: Pick<AdminSection, "to">) =>
	pathname === section.to || pathname.startsWith(`${section.to}/`);

/**
 * The admin sidebar (decision 0320): the dashboard, then the sections the user may open
 * (each route and server function checks again) in their groups. The products are one
 * Products group: each product is one entry that links to its overview and opens to its
 * other sections, open by itself while one of its pages is current. Tabs of a section
 * (`tab`) are left to the palette. The user is at the bottom.
 *
 * On desktop it collapses to icons (labels move into tooltips, a product is its icon; the
 * open state is the `sidebar` preference, so the server renders it); on phones it is a
 * sheet opened from the topbar.
 */
export function AdminSidebar() {
	const permissions = usePermissions();
	const sections = permittedSections(permissions).filter((section) => !section.tab);
	const inGroup = (group: AdminGroup) => sections.filter((section) => section.group === group);
	const products = ADMIN_GROUPS.filter((group) => ADMIN_PRODUCT_ICONS[group] && inGroup(group).length > 0);
	const firstProduct = ADMIN_GROUPS.find((group) => ADMIN_PRODUCT_ICONS[group]);
	return (
		<Sidebar collapsible="icon" data-testid="admin-sidebar">
			{/* One landmark around all of it: axe's region rule wants the brand and the user inside one too. */}
			<nav aria-label={m.admin_sidebar_label()} className="flex min-h-0 flex-1 flex-col">
				<SidebarHeader>
					<SidebarMenu>
						<SidebarMenuItem>
							<SidebarMenuButton asChild size="lg" tooltip={clientEnv.VITE_APP_TITLE}>
								<Link to="/admin">
									<BrandMark className="size-7" />
									<span className="truncate font-semibold text-heading">{clientEnv.VITE_APP_TITLE}</span>
								</Link>
							</SidebarMenuButton>
						</SidebarMenuItem>
					</SidebarMenu>
				</SidebarHeader>
				<SidebarContent>
					<SidebarGroup>
						<SidebarGroupContent>
							<SidebarMenu>
								<NavLink item={DASHBOARD} />
							</SidebarMenu>
						</SidebarGroupContent>
					</SidebarGroup>
					{ADMIN_GROUPS.map((group) => {
						if (ADMIN_PRODUCT_ICONS[group]) {
							// The products share one group, drawn where the first of them stands.
							if (group !== firstProduct || products.length === 0) return null;
							return (
								<NavGroup key="products" label={m.admin_group_products()}>
									{products.map((product) => (
										<ProductLink key={product} product={product} sections={inGroup(product)} />
									))}
								</NavGroup>
							);
						}
						const items = inGroup(group);
						if (items.length === 0) return null;
						return (
							<NavGroup key={group} label={ADMIN_GROUP_LABELS[group]()}>
								{items.map((item) => (
									<NavLink key={item.to} item={item} />
								))}
							</NavGroup>
						);
					})}
				</SidebarContent>
				<SidebarFooter>
					<UserMenu variant="sidebar" signedOutTo={ADMIN_SIGNED_OUT_TO} />
				</SidebarFooter>
				<SidebarRail />
			</nav>
		</Sidebar>
	);
}

function NavGroup({ label, children }: { label: string; children: React.ReactNode }) {
	return (
		<SidebarGroup>
			<SidebarGroupLabel>{label}</SidebarGroupLabel>
			<SidebarGroupContent>
				<SidebarMenu>{children}</SidebarMenu>
			</SidebarGroupContent>
		</SidebarGroup>
	);
}

function NavLink({ item }: { item: NavItem }) {
	const { setOpenMobile } = useSidebar();
	return (
		<SidebarMenuItem>
			<SidebarMenuButton asChild tooltip={item.label()} className="data-[active=true]:[&>svg]:text-primary">
				{/* The router marks the current section (data-active); on phones the sheet closes once a page is picked. */}
				<Link
					to={item.to}
					activeOptions={item.activeOptions}
					activeProps={{ "data-active": true }}
					onClick={() => setOpenMobile(false)}
				>
					<item.icon aria-hidden />
					<span>{item.label()}</span>
				</Link>
			</SidebarMenuButton>
		</SidebarMenuItem>
	);
}

/**
 * A product: its name links to its first section (the overview), and the chevron opens
 * its other sections beneath. It is open while one of its pages is current, until the
 * user closes it; the server renders the same, since both read the path.
 */
function ProductLink({ product, sections }: { product: AdminGroup; sections: ReadonlyArray<AdminSection> }) {
	const { setOpenMobile } = useSidebar();
	const pathname = useRouterState({ select: (state) => state.location.pathname });
	const [chosen, setChosen] = useState<boolean>();
	const [home, ...rest] = sections;
	const Icon = ADMIN_PRODUCT_ICONS[product];
	if (!home || !Icon) return null;
	const name = ADMIN_GROUP_LABELS[product]();
	const current = sections.some((section) => isWithin(pathname, section));
	const open = chosen ?? current;
	return (
		<Collapsible asChild open={open} onOpenChange={setChosen}>
			<SidebarMenuItem>
				<SidebarMenuButton
					asChild
					tooltip={name}
					// Collapsed to icons, the product stands for all its pages: marked while one of them is current.
					className={cn(
						"data-[active=true]:[&>svg]:text-primary",
						current &&
							"group-data-[collapsible=icon]:bg-sidebar-accent group-data-[collapsible=icon]:[&>svg]:text-primary",
					)}
				>
					<Link
						to={home.to}
						activeOptions={home.activeOptions}
						activeProps={{ "data-active": true }}
						onClick={() => setOpenMobile(false)}
					>
						<Icon aria-hidden />
						<span>{name}</span>
					</Link>
				</SidebarMenuButton>
				{rest.length > 0 ? (
					<>
						<CollapsibleTrigger asChild>
							<SidebarMenuAction
								aria-label={m.admin_sidebar_product_pages({ name })}
								className="top-1 size-6 [&>svg]:-rotate-90 [&>svg]:transition-transform rtl:[&>svg]:rotate-90 data-[state=open]:[&>svg]:rotate-0"
							>
								<ChevronDownIcon aria-hidden />
							</SidebarMenuAction>
						</CollapsibleTrigger>
						<CollapsibleContent>
							<SidebarMenuSub>
								{rest.map((section) => (
									<SidebarMenuSubItem key={section.to}>
										<SidebarMenuSubButton asChild>
											<Link
												to={section.to}
												activeOptions={section.activeOptions}
												activeProps={{ "data-active": true }}
												onClick={() => setOpenMobile(false)}
											>
												<span>{section.label()}</span>
											</Link>
										</SidebarMenuSubButton>
									</SidebarMenuSubItem>
								))}
							</SidebarMenuSub>
						</CollapsibleContent>
					</>
				) : null}
			</SidebarMenuItem>
		</Collapsible>
	);
}
