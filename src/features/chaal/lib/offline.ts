import { PIECE_CODES } from "../board/lib/fen";
import { CHAAL_SOUNDS, soundFile } from "../board/lib/sounds";
import { engineFiles } from "../engine/lib/files";
import { CHAAL_PIECE_SETS } from "../settings/lib/preferences";

/**
 * What Chaal's service worker saves when it installs, beside its shell, so a game against the
 * computer plays offline (decision 0472): the engine of the worker's language (served inside its
 * scope, so the engine's worker is one of its clients), every piece of every set and every sound.
 */
export const chaalOfflineFiles = (locale: string): string[] => {
	const engine = engineFiles(locale);
	return [
		engine.script,
		engine.wasm,
		...CHAAL_PIECE_SETS.flatMap((set) => PIECE_CODES.map((piece) => `/chaal/pieces/${set}/${piece}.svg`)),
		...CHAAL_SOUNDS.map(soundFile),
	];
};
