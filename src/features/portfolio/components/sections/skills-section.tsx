import { m } from "@/paraglide/messages";
import { cn } from "../../lib/cn";
import { cssVars } from "../../lib/css-vars";
import type { Skill } from "../../types";
import { SectionHeading } from "../primitives/section-header";

/**
 * The toolbox takes the columns the areas leave free on wide screens, its
 * names flowing down them, so a short list of areas never leaves the field empty.
 */
const TOOLBOX_SPAN = [
	{ item: "sm:col-span-2 lg:col-span-5", list: "columns-2 md:columns-3 lg:columns-5" },
	{ item: "lg:col-span-4", list: "sm:columns-2 lg:columns-4" },
	{ item: "lg:col-span-3", list: "lg:columns-3" },
	{ item: "lg:col-span-2", list: "lg:columns-2" },
	{ item: "", list: "" },
] as const;

type SkillsSectionProps = {
	skills: ReadonlyArray<Skill>;
	toolbox: ReadonlyArray<string>;
};

/**
 * What the owner works with, as columns of names at one size: each area of
 * practice in full ink, what it covers under it, and the daily toolbox in the
 * columns left.
 */
export function SkillsSection({ skills, toolbox }: SkillsSectionProps) {
	const span = TOOLBOX_SPAN[skills.length % 5] ?? TOOLBOX_SPAN[4];
	return (
		<section id="skills" aria-labelledby="skills-title" className="hm-section">
			<div className="hm-container flex flex-col gap-[clamp(3rem,6vw,5rem)]">
				<SectionHeading id="skills-title" title={m.portfolio_capabilities_heading()} />
				<ul className="grid grid-cols-1 gap-x-(--hm-gutter) gap-y-12 sm:grid-cols-2 lg:grid-cols-5">
					{skills.map((skill, position) => (
						<li
							key={skill.id}
							lang={skill.lang}
							className="hm-reveal flex flex-col gap-3"
							style={cssVars({ "--hm-i": position })}
						>
							<h3 className="font-semibold text-hm-body">{skill.title}</h3>
							<p className="text-hm-muted text-hm-small">{skill.summary}</p>
							<ul aria-label={skill.title} className="flex flex-col gap-1 pt-2 text-hm-body">
								{skill.skills.map((name) => (
									<li key={name}>{name}</li>
								))}
							</ul>
						</li>
					))}
					<li className={cn("hm-reveal flex flex-col gap-3", span.item)} style={cssVars({ "--hm-i": skills.length })}>
						<h3 className="font-semibold text-hm-body">{m.portfolio_capabilities_toolbox()}</h3>
						<ul
							aria-label={m.portfolio_capabilities_toolbox()}
							className={cn("gap-x-(--hm-gutter) pt-2 text-hm-body", span.list)}
						>
							{toolbox.map((tool) => (
								<li key={tool} className="break-inside-avoid pb-1">
									{tool}
								</li>
							))}
						</ul>
					</li>
				</ul>
			</div>
		</section>
	);
}
