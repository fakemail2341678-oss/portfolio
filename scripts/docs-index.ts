// Writes the index in docs/decisions/README.md from the headings of the files beside it (Part 9
// Task 127a; one file per Part since decision 0368).
//
//   pnpm docs:index
import { INDEX_FILE, writeDecisionsIndex } from "./lib/decisions-index.ts";

console.log(writeDecisionsIndex() ? `${INDEX_FILE}: index written` : `${INDEX_FILE}: index already current`);
