/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { getCharContainingOffset } from '../../../../base/common/strings.js';

/** The language of LaTeX documents, whose name while unsaved is their title, not their first line. */
export const LATEX_LANGUAGE_ID = 'latex';

/** The lines from the start of a LaTeX document in which its \title is looked for. */
export const LATEX_TITLE_LINES = 200;

const TITLE_NAME_MAX_LENGTH = 60;

/** The combining characters of LaTeX's accents. */
const ACCENTS: { readonly [accent: string]: string } = {
	'`': '\u0300', '\'': '\u0301', '^': '\u0302', '~': '\u0303', '=': '\u0304', 'u': '\u0306', '.': '\u0307', '"': '\u0308',
	'r': '\u030A', 'H': '\u030B', 'v': '\u030C', 'c': '\u0327', 'k': '\u0328'
};

/** The commands that stand for letters and words. */
const WORDS: { readonly [command: string]: string } = {
	ss: '\u00DF', o: '\u00F8', O: '\u00D8', l: '\u0142', L: '\u0141', ae: '\u00E6', AE: '\u00C6', oe: '\u0153', OE: '\u0152', aa: '\u00E5', AA: '\u00C5',
	i: 'i', j: 'j', TeX: 'TeX', LaTeX: 'LaTeX', dots: '\u2026', ldots: '\u2026', textendash: '\u2013', textemdash: '\u2014'
};

/** The commands taken away with their arguments, and how many they have. */
const DROPPED: { readonly [command: string]: number } = {
	thanks: 1, footnote: 1, footnotetext: 1, label: 1, index: 1, cite: 1, citep: 1, citet: 1, vspace: 1, hspace: 1, color: 1, textcolor: 1, fontsize: 2, texorpdfstring: 1
};

/** The place after the group in braces or brackets that starts at `start`, or `undefined` when none starts there or it has no end. */
function groupEnd(text: string, start: number, open = '{', close = '}'): number | undefined {
	if (text[start] !== open) {
		return undefined;
	}
	let depth = 0;
	for (let i = start; i < text.length; i++) {
		if (text[i] === '\\') {
			i++;
		} else if (text[i] === open) {
			depth++;
		} else if (text[i] === close && --depth === 0) {
			return i + 1;
		}
	}
	return undefined;
}

/** The place of the first character from `start` that is not a space. */
function skipSpaces(text: string, start: number): number {
	let i = start;
	while (i < text.length && /\s/.test(text[i])) {
		i++;
	}
	return i;
}

/** The place after the optional argument in brackets, if any, and the spaces around it. */
function skipOptional(text: string, start: number): number {
	const i = skipSpaces(text, start);
	return skipSpaces(text, groupEnd(text, i, '[', ']') ?? i);
}

/** `text` without the commands of `DROPPED` and their arguments. */
function dropCommands(text: string): string {
	let result = '';
	let last = 0;
	const command = /\\(?:(?<name>[a-zA-Z]+)\*?|[^a-zA-Z])/g;
	for (let match = command.exec(text); match; match = command.exec(text)) {
		const count = Object.hasOwn(DROPPED, match.groups?.name ?? '') ? DROPPED[match.groups!.name] : 0;
		let end: number | undefined = count ? match.index + match[0].length : undefined;
		for (let i = 0; i < count && end !== undefined; i++) {
			end = groupEnd(text, skipOptional(text, end));
		}
		if (end !== undefined) {
			result += text.slice(last, match.index);
			last = command.lastIndex = end;
		}
	}
	return result + text.slice(last);
}

/** The argument of \title as a reader sees it, on one line. */
function plainText(title: string): string {
	return dropCommands(title)
		.replace(/\\\\(?:\s*\[[^\]]*\])?/g, ' ')
		.replace(/\\(?<accent>[`'^"~=.]|[uvHcrk](?=\s*\{))\s*(?:\{\\?(?<braced>[a-zA-Z])\}|\\?(?<bare>[a-zA-Z]))/g, (_match, accent: string, braced: string | undefined, bare: string | undefined) => `${braced ?? bare}${ACCENTS[accent]}`.normalize('NFC'))
		.replace(/\\(?<name>[a-zA-Z]+)\*?(?:\s*\[[^\]]*\])?(?:\{\}|[ \t\r\n]*)/g, (match, name: string) => Object.hasOwn(WORDS, name) ? WORDS[name] : /^\\[a-z]*(?:quad|space)/.test(match) ? ' ' : '')
		.replace(/\\[-!/]/g, '')
		.replace(/\\[ ,;:]|(?<!\\)~/g, ' ')
		.replace(/(?<!\\)[{}$]/g, '')
		.replace(/\\(?<character>[&%$#_{}])/g, '$<character>')
		.replace(/---/g, '\u2014').replace(/--/g, '\u2013')
		.replace(/``/g, '\u201C').replace(/''/g, '\u201D')
		.replace(/\u202E/g, '')
		.replace(/\s+/g, ' ')
		.trim();
}

/** The title of a LaTeX document, the argument of its first \title with words in it, cut after a word when it is long; `undefined` when it has none. */
export function latexTitle(text: string): string | undefined {
	const source = text.replace(/(?<escaped>\\[\\%])|%.*(?:\r?\n[ \t]*)?/g, (_match, escaped: string | undefined) => escaped ?? '');
	for (const match of source.matchAll(/\\title(?![a-zA-Z@])/g)) {
		const start = skipOptional(source, match.index + match[0].length);
		const end = groupEnd(source, start);
		const title = end === undefined ? '' : plainText(source.slice(start + 1, end - 1));
		if (!/[\p{L}\p{N}]/u.test(title)) {
			continue;
		}
		if (title.length <= TITLE_NAME_MAX_LENGTH) {
			return title;
		}
		const cut = title.substring(0, getCharContainingOffset(title, TITLE_NAME_MAX_LENGTH)[0]);
		const space = title[cut.length] === ' ' ? cut.length : cut.lastIndexOf(' ');
		return (space > 0 ? cut.substring(0, space) : cut).replace(/[\s,;:\u2013\u2014-]+$/, '');
	}
	return undefined;
}

/** The file name to suggest for a LaTeX document called `name`: without the characters that some system refuses in file names. */
export function latexFileName(name: string): string {
	return `${name.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').replace(/[\s.]+$/, '').trim()}.tex`;
}
