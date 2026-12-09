import { useState } from "react";
import { useChaalStatus } from "@/features/chaal/shell/hooks/use-chaal-status";
import { m } from "@/paraglide/messages";
import { Choice } from "../../local/components/choice-picker";
import { clockOptions, dayOptions } from "../lib/online";

/** The pace: real time or correspondence, then the clock or the days. */
export function PaceField({
	value,
	onChange,
	name,
}: {
	value: string;
	onChange: (value: string) => void;
	name: string;
}) {
	const kind = value.startsWith("d") ? "days" : "clock";
	// Switching between the two keeps what was chosen in each.
	const [lastClock, setLastClock] = useState(() => (kind === "clock" ? value : "600+5"));
	const [lastDays, setLastDays] = useState(() => (kind === "days" ? value : "d3"));
	return (
		<>
			<Choice
				legend={m.chaal_online_pace()}
				name={`${name}-kind`}
				value={kind}
				onChange={(next) => onChange(next === "days" ? lastDays : lastClock)}
				columns={2}
				options={[
					{ value: "clock", label: m.chaal_online_real_time() },
					{ value: "days", label: m.chaal_online_correspondence() },
				]}
				testId={`${name}-kind`}
			/>
			{kind === "clock" ? (
				<Choice
					legend={m.chaal_play_clock()}
					name={`${name}-clock`}
					value={value}
					onChange={(next) => {
						setLastClock(next);
						onChange(next);
					}}
					columns={4}
					options={clockOptions()}
					testId={`${name}-clock`}
				/>
			) : (
				<Choice
					legend={m.chaal_online_days_legend()}
					name={`${name}-days`}
					value={value}
					onChange={(next) => {
						setLastDays(next);
						onChange(next);
					}}
					columns={4}
					options={dayOptions()}
					testId={`${name}-days`}
				/>
			)}
		</>
	);
}

/** Rated or casual; without rated play (the admin's switch) the choice isn't offered. */
export function RatedField({
	value,
	onChange,
	name,
}: {
	value: boolean;
	onChange: (value: boolean) => void;
	name: string;
}) {
	const status = useChaalStatus();
	if (status?.play.rated === false) return null;
	return (
		<Choice
			legend={m.chaal_online_mode()}
			name={`${name}-rated`}
			value={value ? "rated" : "casual"}
			onChange={(next) => onChange(next === "rated")}
			columns={2}
			options={[
				{ value: "casual", label: m.chaal_online_casual() },
				{ value: "rated", label: m.chaal_online_rated() },
			]}
			testId={`${name}-rated`}
		/>
	);
}
