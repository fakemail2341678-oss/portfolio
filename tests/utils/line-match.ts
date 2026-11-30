/**
 * The lines of `template` that `target` does not have, in order: what is left of `template`
 * after its longest common subsequence of lines with `target` (blank lines left out). Used
 * by tests/unit/standard/generator-test-crud.test.ts to keep the generator's output and
 * Test CRUD the same code (PLAN Task 110a).
 */
export function unmatchedLines(template: string, target: string): string[] {
	const a = template.replace(/\r\n/g, "\n").split("\n");
	const b = target.replace(/\r\n/g, "\n").split("\n");
	// lengths[i][j]: the longest common subsequence of a[i..] and b[j..].
	const lengths = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
	for (let i = a.length - 1; i >= 0; i--) {
		const row = lengths[i] as Uint32Array;
		const next = lengths[i + 1] as Uint32Array;
		for (let j = b.length - 1; j >= 0; j--) {
			row[j] = a[i] === b[j] ? (next[j + 1] as number) + 1 : Math.max(next[j] as number, row[j + 1] as number);
		}
	}
	const left: string[] = [];
	let i = 0;
	let j = 0;
	while (i < a.length) {
		const line = a[i] as string;
		if (j < b.length && line === b[j]) {
			i++;
			j++;
		} else if (j < b.length && (lengths[i]?.[j + 1] as number) >= (lengths[i + 1]?.[j] as number)) {
			j++;
		} else {
			if (line.trim() !== "") left.push(line);
			i++;
		}
	}
	return left;
}
