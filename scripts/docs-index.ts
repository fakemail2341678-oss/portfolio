// Writes the index at the top of docs/decisions.md from its headings (Part 9 Task 127a).
//
//   pnpm docs:index
import { DECISIONS_FILE, writeDecisionsIndex } from "./lib/decisions-index.ts";

console.log(writeDecisionsIndex() ? `${DECISIONS_FILE}: index written` : `${DECISIONS_FILE}: index already current`);
