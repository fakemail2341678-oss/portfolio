/**
 * Call numbers (decision 0449): like a library card's, a lesson's address in the course, its
 * module's place and its own, "2.3". The course's order makes them, so a lesson added in the
 * middle renumbers the ones after it, as a reshelved drawer does.
 */
export function callNumbers(modules: ReadonlyArray<{ lessons: ReadonlyArray<{ slug: string }> }>): Map<string, string> {
	const numbers = new Map<string, string>();
	for (const [moduleIndex, module] of modules.entries())
		for (const [lessonIndex, lesson] of module.lessons.entries())
			numbers.set(lesson.slug, `${moduleIndex + 1}.${lessonIndex + 1}`);
	return numbers;
}
