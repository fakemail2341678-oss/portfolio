import "@tanstack/react-start/server-only";
import { sql } from "drizzle-orm";
import {
	portfolioExperience,
	portfolioPost,
	portfolioProcessStep,
	portfolioProfile,
	portfolioProject,
	portfolioSkill,
	portfolioTestimonial,
} from "@/server/db/schema/portfolio";
import type { Db } from "@/server/db/types";

/** The tables the answer's content is read from. */
const CONTENT_TABLES = [
	portfolioProfile,
	portfolioProject,
	portfolioPost,
	portfolioExperience,
	portfolioSkill,
	portfolioProcessStep,
	portfolioTestimonial,
];

/**
 * The content's version in one query: each table's row count and last write. A save
 * changes `updated_at`, a delete the count, so any edit gives a new stamp (decision 0387).
 */
export async function contentStamp(db: Db): Promise<string> {
	const parts = CONTENT_TABLES.map(
		(table) => sql`(select count(*) || ':' || coalesce(max(${table.updatedAt})::text, '') from ${table})`,
	);
	const [row] = await db
		.select({ stamp: sql<string>`concat_ws('|', ${sql.join(parts, sql`, `)})` })
		.from(sql`(values (1)) as one (x)`);
	return row?.stamp ?? "";
}
