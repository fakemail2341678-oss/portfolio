import "@tanstack/react-start/server-only";
import type {
	__Pascal__Input,
	__Pascal__Item,
	__Pascal__Paged,
	__Pascal__Update,
} from "@/features/__product__/__name__/schema";
import type { __Pascal__ListInput } from "@/features/__product__/__name__/search";
import { inTransaction } from "@/server/db/transaction";
import type { __Services__ } from "__servicesFrom__";
import * as repo from "./repository";

/**
 * What __Product__'s __Title__ functions do once their guards and the input check have passed
 * (src/functions/__product__/__name__.ts calls these and nothing else). Access is resolved
 * first: every call acts on the caller's own rows, and another user's row is NOT_FOUND
 * (tests/server/__product__-__name__.test.ts is its access matrix).
 */

/** What these calls use of __Product__'s services: the database and who is calling. */
export type __Pascal__Services = Pick<__Services__, "db"> & {
	__ownerKey__: Pick<__Services__["__ownerKey__"], "__ownerField__">;
};

const ownerOf = (services: __Pascal__Services) => services.__ownerKey__.__ownerField__;

export const list = (services: __Pascal__Services, input: __Pascal__ListInput): Promise<__Pascal__Paged> =>
	repo.list__Pascal__(services.db, ownerOf(services), input);

export function create(services: __Pascal__Services, input: __Pascal__Input): Promise<__Pascal__Item> {
	return inTransaction(services.db, (tx) => repo.insert__Pascal__(tx, ownerOf(services), input));
}

/** Saves the edit if the row is the caller's and nobody changed it since `updatedAt` (else NOT_FOUND or a stale CONFLICT). */
export function update(services: __Pascal__Services, { id, updatedAt, ...fields }: __Pascal__Update): Promise<__Pascal__Item> {
	return inTransaction(services.db, async (tx) => {
		await repo.getOwn__Pascal__(tx, ownerOf(services), id);
		return repo.update__Pascal__(tx, id, fields, updatedAt);
	});
}

/** Deletes the caller's rows among `ids`; anyone else's, and missing ids, are ignored. */
export async function remove(services: __Pascal__Services, ids: ReadonlyArray<string>): Promise<{ deleted: number }> {
	const deleted = await inTransaction(services.db, (tx) => repo.delete__Pascal__(tx, ownerOf(services), ids));
	return { deleted };
}
