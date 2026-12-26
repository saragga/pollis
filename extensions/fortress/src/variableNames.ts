/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/** A name in a program, at a line and column counted from 0. */
export interface IName {
	readonly line: number;
	readonly column: number;
	readonly name: string;
}

/** The program with its comments, which can hold others, and its texts as spaces, so that each name stays where it was. */
function onlyCode(source: string): string {
	let code = '';
	let depth = 0;
	for (const { 0: part } of source.matchAll(/\(\*\).*|\(\*|\*\)|"(?:[^"\\\n]|\\.)*"|[^(*")]+|[^]/g)) {
		if (part === '(*') {
			depth++;
		}
		const blank = depth > 0 || part.startsWith('(*)') || part.length > 1 && part.startsWith('"');
		code += blank ? part.replace(/[^\n]/g, ' ') : part;
		if (part === '*)' && depth > 0) {
			depth--;
		}
	}
	return code;
}

/** The names, each once to a line, from the start of the function or object that holds `lastLine` to that line. */
export function variableNames(source: string, lastLine: number): IName[] {
	const lines = onlyCode(source).split('\n').slice(0, lastLine + 1);
	let first = lines.length - 1;
	while (first > 0 && !/^(?!end\b)\p{L}/u.test(lines[first])) {
		first--;
	}
	const names: IName[] = [];
	for (let line = first; line < lines.length; line++) {
		const seen = new Set<string>();
		for (const match of lines[line].matchAll(/[\p{L}_][\p{L}\p{N}_']*/gu)) {
			if (!seen.has(match[0])) {
				seen.add(match[0]);
				names.push({ line, column: match.index, name: match[0] });
			}
		}
	}
	return names;
}
