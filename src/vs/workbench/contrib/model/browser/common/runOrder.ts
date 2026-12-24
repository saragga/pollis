/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The order in which the code of a panel or of a notebook runs, when it is not the order in which it is shown: that of a
// Pluto notebook, whose cells run by what each uses of the others. A piece of code says its place with a number
// (`runOrder` in a panel's TOML); one that says none runs right after the piece shown before it.

/** The places, 1, 2, 3..., in which pieces of code shown in this order run, given the number of each that has one. */
export function runPlaces(orders: readonly (number | undefined)[]): number[] {
	let last = 0;
	const keys = orders.map(order => last = order ?? last);
	const places: number[] = [];
	[...keys.keys()].sort((a, b) => keys[a] - keys[b] || a - b).forEach((index, place) => { places[index] = place + 1; });
	return places;
}

/**
 * The pieces shown in this order, as a notebook that runs from top to bottom needs them: each piece of code after all
 * those that run before it, which move up to just above the first that comes after them, and the pieces that are not
 * code where they are. `orderOf` gives the number of a piece of code, and `isCode` says which pieces are code.
 */
export function inRunOrder<T>(pieces: readonly T[], isCode: (piece: T) => boolean, orderOf: (piece: T) => number | undefined): T[] {
	const code = pieces.filter(isCode);
	const places = runPlaces(code.map(orderOf));
	const running = [...code.keys()].sort((a, b) => places[a] - places[b]);
	const ordered: T[] = [];
	let shown = 0;
	let put = 0;
	for (const piece of pieces) {
		if (!isCode(piece)) {
			ordered.push(piece);
			continue;
		}
		for (const place = places[shown++]; put < place; put++) {
			ordered.push(code[running[put]]);
		}
	}
	return ordered;
}
