import { m } from "@/paraglide/messages";
import type { ProviderKind } from "./types";

/**
 * Names for TMDB's English values (statuses, departments, key jobs, video kinds), in
 * the page's language. One we don't know is shown as TMDB sends it.
 */

type Labels = Readonly<Record<string, () => string>>;

const STATUS: Labels = {
	Released: m.marquee_status_released,
	"Post Production": m.marquee_status_post_production,
	"In Production": m.marquee_status_in_production,
	Planned: m.marquee_status_planned,
	Rumored: m.marquee_status_rumored,
	Canceled: m.marquee_status_canceled,
	"Returning Series": m.marquee_status_returning,
	Ended: m.marquee_status_ended,
	Pilot: m.marquee_status_pilot,
};

const DEPARTMENTS: Labels = {
	Acting: m.marquee_department_acting,
	Directing: m.marquee_department_directing,
	Writing: m.marquee_department_writing,
	Production: m.marquee_department_production,
	Creator: m.marquee_department_creator,
	Sound: m.marquee_department_sound,
	Camera: m.marquee_department_camera,
	Editing: m.marquee_department_editing,
	Art: m.marquee_department_art,
	"Costume & Make-Up": m.marquee_department_costume,
	"Visual Effects": m.marquee_department_visual_effects,
	Lighting: m.marquee_department_lighting,
	Crew: m.marquee_department_crew,
};

const JOBS: Labels = {
	Director: m.marquee_job_director,
	Creator: m.marquee_job_creator,
	Screenplay: m.marquee_job_screenplay,
	Writer: m.marquee_job_writer,
	Story: m.marquee_job_story,
	Novel: m.marquee_job_novel,
	Characters: m.marquee_job_characters,
	"Original Music Composer": m.marquee_job_composer,
	"Director of Photography": m.marquee_job_photography,
	Editor: m.marquee_job_editor,
	Producer: m.marquee_job_producer,
};

const VIDEOS: Labels = {
	Trailer: m.marquee_video_trailer,
	Teaser: m.marquee_video_teaser,
	Clip: m.marquee_video_clip,
	Featurette: m.marquee_video_featurette,
	"Behind the Scenes": m.marquee_video_behind,
	Bloopers: m.marquee_video_bloopers,
	"Opening Credits": m.marquee_video_opening,
};

const PROVIDER_KINDS: Readonly<Record<ProviderKind, () => string>> = {
	stream: m.marquee_watch_stream,
	free: m.marquee_watch_free,
	ads: m.marquee_watch_ads,
	rent: m.marquee_watch_rent,
	buy: m.marquee_watch_buy,
};

const named = (labels: Labels) => (value: string) => labels[value]?.() ?? value;

export const statusLabel = named(STATUS);
export const departmentLabel = named(DEPARTMENTS);
export const jobLabel = named(JOBS);
export const videoLabel = named(VIDEOS);
export const providerKindLabel = (kind: ProviderKind) => PROVIDER_KINDS[kind]();
export const PROVIDER_ORDER: ReadonlyArray<ProviderKind> = ["stream", "free", "ads", "rent", "buy"];
