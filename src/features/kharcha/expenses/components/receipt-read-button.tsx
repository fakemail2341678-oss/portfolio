import { useQuery } from "@tanstack/react-query";
import { LoaderCircleIcon, ScanTextIcon } from "lucide-react";
import { toast } from "sonner";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { errorMessage } from "@/components/errors/error-page";
import { Button } from "@/components/ui/button";
import type { ImageAsset } from "@/features/attachments/schema";
import { m } from "@/paraglide/messages";
import { kharchaMutations, kharchaUploadsQueryOptions } from "../../queries";
import type { ReceiptReading } from "../../types";

/**
 * "Read the receipt" in the expense dialog (decision 0378): the AI (Google Gemini) reads the
 * first receipt into the amount, currency, date, merchant and title, which the person checks
 * before saving. It runs only on their click, and the note beside it says the picture goes to
 * Google. Hidden when the server can't read receipts (no Gemini key) or there is none yet.
 */
export function ReceiptReadButton({
	receipt,
	onRead,
}: {
	receipt: ImageAsset | undefined;
	onRead: (reading: ReceiptReading) => void;
}) {
	// useQuery: the upload settings the receipts field above has read already (the same key).
	const { data: settings } = useQuery(kharchaUploadsQueryOptions());
	// Nothing is written: the answer fills the form, so no list is refreshed.
	const read = useCrudMutation(
		{
			...kharchaMutations.readReceipt(),
			onSuccess: (reading) => {
				const found = [reading.amount, reading.spentOn, reading.merchant, reading.title].some(
					(value) => value !== null,
				);
				if (!found) {
					toast.info(m.kharcha_receipt_read_nothing());
					return;
				}
				onRead(reading);
				toast.success(m.kharcha_receipt_read_done());
			},
		},
		{
			invalidate: [],
			onFailure: (error) => toast.error(m.kharcha_receipt_read_failed(), { description: errorMessage(error) }),
		},
	);
	if (!settings?.reading || !receipt) return null;

	return (
		<div className="flex flex-col items-start gap-1.5">
			<Button
				type="button"
				variant="outline"
				size="sm"
				disabled={read.isPending}
				onClick={() => read.mutate(receipt.id)}
			>
				{read.isPending ? (
					<LoaderCircleIcon className="animate-spin motion-reduce:animate-none" aria-hidden />
				) : (
					<ScanTextIcon aria-hidden />
				)}
				{read.isPending ? m.kharcha_receipt_reading() : m.kharcha_receipt_read()}
			</Button>
			<p className="text-caption text-kh-muted">{m.kharcha_receipt_read_note()}</p>
		</div>
	);
}
