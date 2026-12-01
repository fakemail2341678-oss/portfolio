import { deleteFrom, type GameTree, type TreeNode } from "../../chess/lib/tree";
import {
	ANALYSIS_CHILDREN_MAX,
	ANALYSIS_COMMENT_MAX,
	ANALYSIS_COMMENTS_MAX,
	ANALYSIS_NAG_MAX,
	ANALYSIS_NAGS_MAX,
	ANALYSIS_SHAPES_MAX,
	ANALYSIS_TAG_MAX,
} from "../schema";

/**
 * An imported game as an analysis can hold it (`analysis/schema.ts`): what the limits can't
 * take is joined or cut as it comes in, so a game that opens can also be saved.
 */

/** A move's comments: the ones past the limit joined to the last, each as long as one may be. */
function fitComments(comments: ReadonlyArray<string>): string[] {
	const kept = comments.slice(0, ANALYSIS_COMMENTS_MAX - 1);
	const rest = comments.slice(ANALYSIS_COMMENTS_MAX - 1);
	return [...kept, ...(rest.length > 0 ? [rest.join(" ")] : [])].map((text) => text.slice(0, ANALYSIS_COMMENT_MAX));
}

function fitNode(node: TreeNode): TreeNode {
	return {
		...node,
		comments: fitComments(node.comments),
		nags: [...new Set(node.nags)].filter((nag) => nag >= 1 && nag <= ANALYSIS_NAG_MAX).slice(0, ANALYSIS_NAGS_MAX),
		...(node.shapes ? { shapes: node.shapes.slice(0, ANALYSIS_SHAPES_MAX) } : {}),
	};
}

/** A tree within the limits; a position keeps its first variations. */
export function fitTree(tree: GameTree): GameTree {
	let fitted = tree;
	for (const node of Object.values(tree.nodes)) {
		for (const extra of node.children.slice(ANALYSIS_CHILDREN_MAX)) {
			if (fitted.nodes[extra]) fitted = deleteFrom(fitted, extra);
		}
	}
	return {
		...fitted,
		nodes: Object.fromEntries(Object.entries(fitted.nodes).map(([id, node]) => [id, fitNode(node)])),
	};
}

/** The tags an analysis keeps: names it can hold, and values as long as one may be. */
export const fitTags = (tags: Readonly<Record<string, string>>): Record<string, string> =>
	Object.fromEntries(
		Object.entries(tags)
			.filter(([name]) => /^[A-Za-z0-9_]{1,40}$/.test(name))
			.map(([name, value]) => [name, value.slice(0, ANALYSIS_TAG_MAX)]),
	);
