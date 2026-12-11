import { useEffect, useRef, useState } from "react";

/** Whether a drag holds files (not text or a link dragged within the page). */
const hasFiles = (event: DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes("Files");

/**
 * Drop a receipt anywhere: files dragged over any page show where to
 * drop them, and dropping starts an expense with them. Off while a dialog is open (its own
 * fields take files) or before the caller is known.
 */
export function useDropReceipts(onFiles: (files: File[]) => void, enabled: boolean): boolean {
	const [dragging, setDragging] = useState(false);
	const latest = useRef(onFiles);
	latest.current = onFiles;
	useEffect(() => {
		if (!enabled) return;
		let depth = 0;
		const enter = (event: DragEvent) => {
			if (!hasFiles(event)) return;
			depth++;
			setDragging(true);
		};
		const leave = (event: DragEvent) => {
			if (!hasFiles(event)) return;
			depth = Math.max(0, depth - 1);
			if (depth === 0) setDragging(false);
		};
		const over = (event: DragEvent) => {
			if (hasFiles(event)) event.preventDefault();
		};
		const drop = (event: DragEvent) => {
			if (!hasFiles(event)) return;
			event.preventDefault();
			depth = 0;
			setDragging(false);
			const files = Array.from(event.dataTransfer?.files ?? []);
			if (files.length > 0) latest.current(files);
		};
		window.addEventListener("dragenter", enter);
		window.addEventListener("dragleave", leave);
		window.addEventListener("dragover", over);
		window.addEventListener("drop", drop);
		return () => {
			window.removeEventListener("dragenter", enter);
			window.removeEventListener("dragleave", leave);
			window.removeEventListener("dragover", over);
			window.removeEventListener("drop", drop);
			setDragging(false);
		};
	}, [enabled]);
	return dragging;
}
