import { DownloadIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { errorMessage } from "@/components/errors/error-page";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";

/**
 * An app's export (Task 55): `save` reads the rows and writes the file; the button waits
 * while it runs, and a failure is a toast. Notes (Markdown), Habits and Forms' results (CSV).
 */
export function ExportButton({
	label,
	disabled = false,
	save,
}: {
	label: string;
	disabled?: boolean;
	save: () => Promise<void>;
}) {
	const [busy, setBusy] = useState(false);
	const run = async () => {
		setBusy(true);
		try {
			await save();
		} catch (error) {
			toast.error(m.common_toast_failed(), { description: errorMessage(error) });
		} finally {
			setBusy(false);
		}
	};
	return (
		<Button variant="outline" onClick={run} disabled={busy || disabled}>
			<DownloadIcon aria-hidden />
			{label}
		</Button>
	);
}
