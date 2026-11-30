import { Skeleton } from "@/components/ui/skeleton";
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useTablePreferences } from "@/lib/stores/use-stores";
import { m } from "@/paraglide/messages";

/**
 * Placeholder with the table's footprint while a client-side navigation loads
 * (the server always renders real rows). Use it in a route's pendingComponent.
 *
 * It is the same table (decision 0310): the same header height, the same cells with
 * the row padding of the table's density (pass `tableId` for the table's own choice),
 * and each cell as tall as a row's controls, so nothing moves when the rows arrive.
 */
export function DataTableSkeleton({
	columns = 5,
	rows = 8,
	tableId,
}: {
	columns?: number;
	rows?: number;
	/** The DataTable's `tableId`: its own density, when the user set one. */
	tableId?: string;
}) {
	const preferences = useTablePreferences(tableId ?? "");
	return (
		<div
			className="relative overflow-hidden rounded-md border"
			aria-busy="true"
			data-table-density={tableId ? preferences.density : undefined}
			data-testid="table-skeleton"
		>
			<output className="sr-only">{m.table_loading()}</output>
			<table className="w-full text-body" aria-hidden>
				<TableHeader>
					<TableRow className="hover:bg-transparent">
						{Array.from({ length: columns }, (_, column) => (
							// biome-ignore lint/suspicious/noArrayIndexKey: static placeholder cells have no identity.
							<TableHead key={column}>
								<Skeleton className="h-3.5 w-2/3 max-w-32" />
							</TableHead>
						))}
					</TableRow>
				</TableHeader>
				<TableBody>
					{Array.from({ length: rows }, (_, row) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: static placeholder rows have no identity.
						<TableRow key={row} className="hover:bg-transparent">
							{Array.from({ length: columns }, (_, column) => (
								// biome-ignore lint/suspicious/noArrayIndexKey: static placeholder cells have no identity.
								<TableCell key={column}>
									{/* As tall as a row's buttons (an actions menu, a checkbox's target). */}
									<div className="flex h-[calc(var(--control-height)-0.25rem)] items-center">
										<Skeleton className="h-3.5 w-full bg-muted/70" />
									</div>
								</TableCell>
							))}
						</TableRow>
					))}
				</TableBody>
			</table>
		</div>
	);
}
