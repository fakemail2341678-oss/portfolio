import { useEffect, useState } from "react";

/** The time, ticking while it's shown: every second when a clock under an hour is running down, else every half minute. */
export function useNow(fast: boolean): number {
	const [now, setNow] = useState(() => Date.now());
	useEffect(() => {
		setNow(Date.now());
		// timer: the games' time left, a clock's tick and not a debounce or a throttle.
		const timer = setInterval(() => setNow(Date.now()), fast ? 1_000 : 30_000);
		return () => clearInterval(timer);
	}, [fast]);
	return now;
}
