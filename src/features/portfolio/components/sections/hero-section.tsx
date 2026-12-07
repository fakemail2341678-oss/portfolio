import { Link } from "@tanstack/react-router";
import { useMinuteClock } from "@/hooks/use-minute-clock";
import { formatNumber } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { skyAt } from "../../lib/daylight";
import type { Profile, ProjectSummary } from "../../types";
import { HeroRange } from "../art/hero-range-image";
import { AvailabilityNote } from "../chrome/availability-badge";
import { HomeTime } from "../chrome/home-time-badge";
import { FittedName } from "../primitives/fitted-name-mark";
import { ButtonLink, TextAnchor, TextLink } from "../primitives/text-link";

type HeroProfile = Pick<
	Profile,
	"name" | "initials" | "role" | "location" | "timezone" | "availability" | "resume" | "generatedAt" | "lang"
>;

type HeroSectionProps = {
	profile: HeroProfile;
	/** The featured work, listed beside the name (the first four). */
	projects: ReadonlyArray<Pick<ProjectSummary, "slug" | "title" | "client" | "year" | "lang">>;
	/** Size of the whole archive, for the "All work" link. */
	total: number;
};

/** How many projects the first screen names. */
const HERO_PROJECTS = 4;

const year = (value: number) => formatNumber(value, { useGrouping: false });

/**
 * The first screen (Task 120): a band of the range under the sky at this hour,
 * then the owner beside the work. On the left the name, fitted to its column,
 * one sentence saying who and where, the availability, the live time and the
 * one action; on the right the featured work by name, each a link to its case
 * study, so the work and "Get in touch" both stand on the first screen of a
 * laptop. On phones the work follows the action. The sky and the time are drawn
 * for the moment the server read the page and follow the clock after hydration
 * (decision 0182).
 */
export function HeroSection({ profile, projects, total }: HeroSectionProps) {
	const now = useMinuteClock(Date.parse(profile.generatedAt));
	const shown = projects.slice(0, HERO_PROJECTS);
	return (
		<section aria-labelledby="hero-title" className="relative">
			<HeroRange
				seed={profile.initials}
				sky={skyAt(now)}
				className="h-[clamp(8.5rem,38vw,12rem)] md:h-[clamp(8rem,18vw,20rem)]"
			/>
			<div className="hm-container hm-grid items-start gap-y-12 pt-[clamp(1.75rem,3.5vw,3rem)] pb-[clamp(3rem,6vw,5rem)]">
				{/* lang only on the profile's own text: the column's sentence, clock and buttons are the page's language. */}
				<div className="col-span-4 flex flex-col gap-3 md:col-span-7">
					<div className="@container" lang={profile.lang}>
						<FittedName as="h1" id="hero-title" name={profile.name} animate />
					</div>
					<p className="mt-[clamp(0.75rem,1.5vw,1.25rem)] font-medium text-hm-lead">
						{m.portfolio_hero_sentence({ role: profile.role, place: profile.location })}
					</p>
					{profile.availability.note ? (
						<AvailabilityNote availability={profile.availability} lang={profile.lang} className="text-hm-body" />
					) : null}
					<HomeTime
						generatedAt={profile.generatedAt}
						location={profile.location}
						timeZone={profile.timezone}
						className="text-hm-muted"
					/>
					<div className="mt-5 flex flex-wrap items-center gap-x-7 gap-y-4">
						<ButtonLink to="/contact">{m.portfolio_hero_contact()}</ButtonLink>
						{profile.resume ? (
							<TextAnchor href={profile.resume} type="application/pdf">
								{m.portfolio_hero_resume()}
							</TextAnchor>
						) : null}
					</div>
				</div>
				{shown.length > 0 ? (
					<nav aria-labelledby="hero-work-title" className="col-span-4 md:col-span-5 md:col-start-8">
						<h2 id="hero-work-title" className="font-semibold text-hm-muted text-hm-small">
							{m.portfolio_chapter_work()}
						</h2>
						<ul className="mt-3">
							{shown.map((project) => (
								<li key={project.slug} lang={project.lang}>
									<Link
										to="/work/$slug"
										params={{ slug: project.slug }}
										viewTransition
										className="hm-focus group flex items-baseline justify-between gap-6 py-3"
									>
										<span className="hm-display text-[clamp(1.5rem,1.1rem+1.2vw,2.25rem)] leading-tight group-hover:text-hm-action">
											{project.title}
										</span>
										<span className="shrink-0 text-hm-muted text-hm-small">
											{project.client}, {year(project.year)}
										</span>
									</Link>
								</li>
							))}
						</ul>
						<p className="mt-4 text-hm-body">
							<TextLink to="/work">{m.portfolio_work_all({ count: formatNumber(total) })}</TextLink>
						</p>
					</nav>
				) : null}
			</div>
		</section>
	);
}
