import { BanIcon, GalleryHorizontalIcon, LayersIcon, PlusIcon } from "lucide-react";
import type { AdminCommand } from "@/features/admin/commands";
import { m } from "@/paraglide/messages";

/** Marquee's actions in the command palette and on the dashboard (src/features/admin/commands.ts). */
export const marqueeCommands: ReadonlyArray<AdminCommand> = [
	{
		id: "marquee.source.new",
		label: m.command_marquee_source_new,
		icon: PlusIcon,
		permission: "marquee:configure",
		to: "/admin/marquee/sources/new",
		keywords: m.command_marquee_source_new_keywords,
	},
	{
		id: "marquee.title.block",
		label: m.command_marquee_title_block,
		icon: BanIcon,
		permission: "marquee:moderate",
		to: "/admin/marquee/titles/new",
		keywords: m.command_marquee_title_block_keywords,
	},
	{
		id: "marquee.billboard.new",
		label: m.command_marquee_billboard_new,
		icon: GalleryHorizontalIcon,
		permission: "marquee:curate",
		to: "/admin/marquee/billboard/new",
		keywords: m.command_marquee_billboard_new_keywords,
	},
	{
		id: "marquee.collection.new",
		label: m.command_marquee_collection_new,
		icon: LayersIcon,
		permission: "marquee:curate",
		to: "/admin/marquee/collections/new",
		keywords: m.command_marquee_collection_new_keywords,
	},
];
