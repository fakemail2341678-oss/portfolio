import type { QueryClient } from "@tanstack/react-query";
import { noop } from "@tanstack/react-query";
import type { Session } from "@/lib/session";
import type { UploadTransport } from "./lib/upload";

/**
 * A form's upload settings, for the loader of a route whose first screen shows an image field, when
 * the user may upload through the transport: the field shows its state in the server's HTML and the
 * first load asks for nothing (decision 0306). A failure leaves the field to ask when it mounts: the
 * setting never decides whether the page can show. `lib/upload.ts` loads on demand (0194).
 */
export const loadUploadSettings = async (
	queryClient: QueryClient,
	session: Session | null,
	transport: UploadTransport,
) => {
	if (transport.permission && !session?.permissions.includes(transport.permission)) return;
	const { uploadSettingsQueryOptions } = await import("./lib/upload");
	await queryClient.query(uploadSettingsQueryOptions(transport)).catch(noop);
};
