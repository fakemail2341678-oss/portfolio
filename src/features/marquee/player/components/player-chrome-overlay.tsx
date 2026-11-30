import {
	CheckIcon,
	MaximizeIcon,
	MousePointerClickIcon,
	PauseIcon,
	PictureInPicture2Icon,
	PlayIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/i18n/intl";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import type { PlayerCommand } from "../adapters/types";
import { formatClock } from "../lib/machine";

/** What the watch page and the party share around a player (decisions 0236 and 0243). */

/** Clock digits in the page's language ("३४:१०" in Nepali). */
const clock = (seconds: number) => formatClock(seconds).replace(/\d/g, (digit) => formatNumber(Number(digit)));

/**
 * The player's box (PLAN 12.6, "Player size"): as wide as the height allows at 16:9,
 * never wider than the page; theater mode gives it the height the details took. The
 * watch page's lower mask (the line, the controls, the title and the servers, decision
 * 0334) is taller than the party's bar, so its box leaves 13rem where the party's leaves 12.
 */
export const playerBox = (theater: boolean, below: "bar" | "mask" = "bar") =>
	cn(
		"relative mx-auto aspect-video w-full bg-black",
		theater
			? "max-w-[calc((100dvh-7.5rem)*16/9)]"
			: below === "mask"
				? "max-w-[max(20rem,calc((100dvh-13rem)*16/9))]"
				: "max-w-[max(20rem,calc((100dvh-12rem)*16/9))]",
	);

/**
 * The progress line (decision 0334): a native range drawn as the kit's `ProgressBar`,
 * 4 px of yellow on its track (`pd-seek`), with a square thumb while hovered or
 * focused. It seeks when the player obeys commands, and only shows where the player is
 * otherwise; the server renders it at 0, so nothing moves when the player starts.
 */
export function SeekLine({
	position,
	duration,
	enabled,
	onSeek,
	className,
}: {
	position: number;
	duration: number | null;
	enabled: boolean;
	onSeek: (position: number) => void;
	className?: string;
}) {
	const max = Math.max(1, Math.floor(duration ?? 0));
	const share = duration ? Math.min(1, Math.max(0, position / duration)) : 0;
	return (
		<input
			type="range"
			min={0}
			max={max}
			step={1}
			value={Math.min(max, Math.floor(position))}
			disabled={!enabled || !duration}
			onChange={(event) => onSeek(Number(event.target.value))}
			aria-label={m.marquee_player_seek()}
			aria-valuetext={duration ? `${clock(position)} / ${clock(duration)}` : clock(position)}
			style={{ "--pd-seek": `${(share * 100).toFixed(2)}%` } as React.CSSProperties}
			className={cn("pd-seek min-w-0 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", className)}
			data-testid="control-seek"
		/>
	);
}

/**
 * Marquee's own controls, for a player that obeys commands (PLAN 12.5, "Click shield"):
 * play, pause, the clock, a seek line (the party's; the watch page draws its own across
 * the lower mask, `seek={false}`) and fullscreen on our wrapper. *Player menu* lifts the
 * shield for the player's own settings, and says clicks there may open ads.
 */
export function ShieldControls({
	player,
	shielded,
	onShield,
	wrapper,
	enabled,
	seek = true,
}: {
	player: {
		playing: boolean;
		position: number;
		duration: number | null;
		command: (command: PlayerCommand) => void;
	};
	/** False until the player is ready (and for one that doesn't obey commands): shown, so nothing moves, but inert. */
	enabled: boolean;
	shielded: boolean;
	onShield: (on: boolean) => void;
	wrapper: React.RefObject<HTMLDivElement | null>;
	/** False where the page draws the line itself (the watch page's lower mask). */
	seek?: boolean;
}) {
	const toggle = () => player.command({ action: player.playing ? "pause" : "play" });
	return (
		<div
			className={cn("flex min-w-0 items-center gap-2", seek && "flex-1 basis-full sm:basis-auto")}
			data-testid="shield-controls"
		>
			<Button
				variant="ghost"
				size="icon"
				onClick={toggle}
				disabled={!enabled}
				aria-label={player.playing ? m.marquee_player_pause() : m.marquee_player_play()}
				data-testid="control-toggle"
			>
				{player.playing ? <PauseIcon aria-hidden /> : <PlayIcon aria-hidden />}
			</Button>
			<span className="w-24 shrink-0 text-pd-muted text-xs tabular-nums sm:w-28" data-testid="control-time">
				{clock(player.position)}
				{player.duration ? ` / ${clock(player.duration)}` : null}
			</span>
			{seek ? (
				<SeekLine
					position={player.position}
					duration={player.duration}
					enabled={enabled}
					onSeek={(position) => player.command({ action: "seek", position })}
					className="flex-1"
				/>
			) : null}
			<FullscreenButton wrapper={wrapper} disabled={!enabled} />
			<Button
				variant="ghost"
				size="sm"
				aria-pressed={!shielded}
				onClick={() => onShield(!shielded)}
				disabled={!enabled}
				title={m.marquee_player_menu_warning()}
				data-testid="control-player-menu"
			>
				{shielded ? <MousePointerClickIcon aria-hidden /> : <CheckIcon aria-hidden />}
				{shielded ? m.marquee_player_menu() : m.marquee_player_menu_done()}
			</Button>
		</div>
	);
}

/** Full screen on our wrapper, so Marquee's overlays (Up next) stay on top. Works for any player. */
export function FullscreenButton({
	wrapper,
	disabled = false,
}: {
	wrapper: React.RefObject<HTMLDivElement | null>;
	disabled?: boolean;
}) {
	return (
		<Button
			variant="ghost"
			size="icon"
			onClick={() => void wrapper.current?.requestFullscreen?.().catch(() => {})}
			disabled={disabled}
			aria-label={m.marquee_player_fullscreen()}
			data-testid="control-fullscreen"
		>
			<MaximizeIcon aria-hidden />
		</Button>
	);
}

/**
 * Picture-in-picture (`picture-in-picture.ts`): rendered by the server so the bar never
 * shifts; disabled in a browser without Document Picture-in-Picture, and saying why.
 * The watch page hides it on phones (`className`), whose browsers have none.
 */
export function PipButton({
	supported,
	active,
	disabled,
	onToggle,
	className,
}: {
	supported: boolean;
	active: boolean;
	disabled: boolean;
	onToggle: () => void;
	className?: string;
}) {
	return (
		<Button
			variant="ghost"
			size="icon"
			onClick={onToggle}
			disabled={disabled || !supported}
			aria-pressed={active}
			aria-label={m.marquee_player_pip()}
			title={supported ? m.marquee_player_pip() : m.marquee_player_pip_unsupported()}
			className={className}
			data-testid="control-pip"
		>
			<PictureInPicture2Icon aria-hidden />
		</Button>
	);
}
