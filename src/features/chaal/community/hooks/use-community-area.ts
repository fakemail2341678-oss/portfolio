import { useChaalConnection } from "@/features/chaal/shell/hooks/use-chaal-connection";
import { useChaalStatus } from "@/features/chaal/shell/hooks/use-chaal-status";
import { canConnect } from "../../connect/hooks/use-connect";
import type { ChaalFeature } from "../../lib/features";
import type { CommunityArea, LichessUse } from "../components/header";

/** Whether an area is on, from the status every page has. */
export function useAreaOn(area: CommunityArea): boolean {
	const status = useChaalStatus();
	return status?.features[area] !== false;
}

/**
 * Whether the viewer may act on Lichess for an area now: connected with its scopes (`ok`),
 * not connected (`connect`, or `unavailable` when connecting is off), or connected without
 * the area's scopes or with a refused token (`reconnect`).
 */
export function useLichessFor(feature: ChaalFeature): LichessUse {
	const status = useChaalStatus();
	const connection = useChaalConnection();
	if (connection && !connection.revoked && !connection.needsScopesFor.includes(feature)) return "ok";
	if (!canConnect(status)) return "unavailable";
	return connection ? "reconnect" : "connect";
}
