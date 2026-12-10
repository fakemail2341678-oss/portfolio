import { Inline } from "@/features/learn/components/lesson-section";
import type { LearnFlowBlock } from "@/features/learn/schema";

/** A lane's width in the track, in px: the rods sit at its middle. */
const LANE = 28;
/** Where a step's hole sits in its row, in px from the top: level with its text's first line. */
const HOLE = 17;
/** The hole's radius, in px: wide enough for a two-digit step number. */
const RADIUS = 10;

const laneX = (lane: number) => lane * LANE + LANE / 2;

/**
 * One row of the track (decision 0467): every lane's rod, dotted, and the path through it. The path
 * comes in from the step before (straight down on the same lane, an S-bend from another), meets
 * this step's hole, and leaves straight down to the next row, whose own bend starts where it ends.
 * The row's height is its text's, so the downward line is drawn to 100%; the bend is in px, above
 * the hole, and the same in every row.
 */
function TrackRow({
	lanes,
	lane,
	from,
	last,
	number,
}: {
	lanes: number;
	lane: number;
	from: number | undefined;
	last: boolean;
	number: number;
}) {
	const x = laneX(lane);
	return (
		<svg className="absolute inset-0 size-full overflow-visible" aria-hidden focusable="false">
			{Array.from({ length: lanes }, (_, index) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: the lanes are fixed in a fixed order.
				<line key={index} className="sk-flow-rod" x1={laneX(index)} x2={laneX(index)} y1="0" y2="100%" />
			))}
			{from !== undefined && (
				<path
					className="sk-flow-path"
					d={`M ${laneX(from)} 0 C ${laneX(from)} ${HOLE * 0.75}, ${x} ${HOLE * 0.25}, ${x} ${HOLE}`}
				/>
			)}
			{!last && <line className="sk-flow-path" x1={x} x2={x} y1={HOLE} y2="100%" />}
			<circle className="sk-flow-hole" cx={x} cy={HOLE} r={RADIUS} />
			<text className="sk-flow-number" x={x} y={HOLE} textAnchor="middle" dominantBaseline="central">
				{number}
			</text>
		</svg>
	);
}

/**
 * A flow of a lesson (decision 0467): a request's path, drawn as the drawer's rods. Each lane is a
 * rod, named at its head; each step is a hole on its lane, numbered, and the path runs from hole to
 * hole. Beside the track, each step says what happens and names the file that does it, with its
 * lane again, so the list alone (which is what a screen reader reads; the track is hidden from it)
 * tells the whole path, and a phone keeps it legible.
 */
export function FlowCard({ flow }: { flow: LearnFlowBlock }) {
	const width = flow.lanes.length * LANE;
	const caption = `flow-${flow.id}`;
	return (
		<figure aria-labelledby={caption} className="sk-flow min-w-0 px-3 py-3 sm:px-4">
			<div className="sk-flow-head grid items-end gap-x-3 pb-2" style={{ gridTemplateColumns: `${width}px 1fr` }}>
				<div aria-hidden className="flex">
					{flow.lanes.map((lane) => (
						<span key={lane} className="sk-flow-lane font-mono text-sk-muted text-xs" style={{ width: LANE }}>
							{lane}
						</span>
					))}
				</div>
				<figcaption id={caption} className="min-w-0 font-semibold text-sm leading-6 sm:text-base">
					<Inline runs={flow.caption} />
				</figcaption>
			</div>
			<ol className="list-none">
				{flow.steps.map((step, index) => (
					<li
						// biome-ignore lint/suspicious/noArrayIndexKey: a flow's steps are fixed text in a fixed order, and two may name one file.
						key={index}
						className="grid gap-x-3"
						style={{ gridTemplateColumns: `${width}px minmax(0, 1fr)` }}
					>
						<div className="relative">
							<TrackRow
								lanes={flow.lanes.length}
								lane={step.lane}
								from={index === 0 ? undefined : flow.steps[index - 1]?.lane}
								last={index === flow.steps.length - 1}
								number={index + 1}
							/>
						</div>
						<div className="min-w-0 pt-1 pb-4">
							<p className="text-[0.9375rem] leading-6">
								<Inline runs={step.text} />
							</p>
							<p className="flex flex-wrap items-baseline gap-x-2 text-xs leading-5">
								<span className="font-semibold text-sk-muted">{flow.lanes[step.lane]}</span>
								<code className="font-mono text-sk-muted wrap-anywhere">{step.file}</code>
							</p>
						</div>
					</li>
				))}
			</ol>
		</figure>
	);
}
