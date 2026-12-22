/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The structure of a LaTeX document: its parts, chapters, sections and lower divisions, numbered as LaTeX numbers
// them, and its figures and tables with their captions, each at its file and line. The files a document brings in with
// \input, \include and \subfile are read in their place, so that a book split into files has one structure.

import * as path from 'node:path';

/** A part, chapter, section, figure or table of a document, with the entries under it. */
export interface IStructureEntry {
	readonly kind: StructureKind;
	readonly title: string;
	/** Its number as LaTeX prints it (2, 2.3, A, IV), or '' when unnumbered. */
	readonly number: string;
	readonly file: string;
	/** The line of its command, from 0. */
	readonly line: number;
	readonly children: IStructureEntry[];
}

/** What an entry of the structure is. */
export type StructureKind = 'part' | 'chapter' | 'section' | 'subsection' | 'subsubsection' | 'paragraph' | 'figure' | 'table';

/** Reads a file's text, or undefined when it cannot be read. */
export type ReadText = (file: string) => string | undefined;

const DIVISIONS: readonly StructureKind[] = ['part', 'chapter', 'section', 'subsection', 'subsubsection', 'paragraph'];

const FLOATS: Readonly<Record<string, StructureKind>> = {
	'figure': 'figure', 'figure*': 'figure', 'marginfigure': 'figure', 'wrapfigure': 'figure',
	'table': 'table', 'table*': 'table', 'margintable': 'table', 'wraptable': 'table',
};

/** The commands the structure reads, one regular expression for all, at the start of a match. */
const COMMAND = /\\(?<command>part|chapter|section|subsection|subsubsection|paragraph|appendix|frontmatter|mainmatter|backmatter|input|include|subfile|caption|begin|end)\b(?<star>\*)?/g;

/** The deepest files of \input inside \input that are followed, so that a file that brings in itself stops. */
const MAXIMUM_DEPTH = 10;

/** A line's text with its comment taken out: from an unescaped % to the end of the line. */
export function withoutComment(line: string): string {
	for (let i = 0; i < line.length; i++) {
		if (line[i] === '\\') {
			i++;
		} else if (line[i] === '%') {
			return line.slice(0, i);
		}
	}
	return line;
}

/** The content of the group in braces that starts at `start` (a `{`), and the place after it; undefined when unclosed. */
function braced(text: string, start: number): { content: string; end: number } | undefined {
	if (text[start] !== '{') {
		return undefined;
	}
	let depth = 0;
	for (let i = start; i < text.length; i++) {
		const c = text[i];
		if (c === '\\') {
			i++;
		} else if (c === '{') {
			depth++;
		} else if (c === '}') {
			depth--;
			if (depth === 0) {
				return { content: text.slice(start + 1, i), end: i + 1 };
			}
		}
	}
	return undefined;
}

/** The place after spaces and an optional argument in brackets, from `start`. */
function skipOptional(text: string, start: number): number {
	let i = start;
	while (i < text.length && /\s/.test(text[i])) {
		i++;
	}
	if (text[i] === '[') {
		let depth = 0;
		for (; i < text.length; i++) {
			if (text[i] === '[') {
				depth++;
			} else if (text[i] === ']') {
				depth--;
				if (depth === 0) {
					i++;
					break;
				}
			}
		}
		while (i < text.length && /\s/.test(text[i])) {
			i++;
		}
	}
	return i;
}

/** A title as a reader sees it: the commands that only format taken away, and the spaces made single. */
export function plainTitle(title: string): string {
	let text = title.replace(/\\(label|index|footnote|marginnote|sidenote|cite[a-z]*|nmcite|ref)\s*(\[[^\]]*\])?\{[^{}]*\}(\{[^{}]*\})?/g, '');
	text = text.replace(/\\texorpdfstring\{([^{}]*)\}\{[^{}]*\}/g, '$1');
	for (let i = 0; i < 3; i++) {
		text = text.replace(/\\[a-zA-Z]+\*?\s*\{([^{}]*)\}/g, '$1');
	}
	text = text
		.replace(/\\\\/g, ' ')
		.replace(/~/g, ' ')
		.replace(/\\([&%$#_{}])/g, '$1')
		.replace(/\\[a-zA-Z]+\s*/g, '')
		.replace(/[{}$]/g, '')
		.replace(/\s+/g, ' ')
		.trim();
	return text;
}

/** Roman numerals in capitals, as \part numbers. */
function roman(n: number): string {
	const numerals: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
	let result = '';
	for (const [value, numeral] of numerals) {
		while (n >= value) {
			result += numeral;
			n -= value;
		}
	}
	return result;
}

/** Letters A, B... Z, AA..., as chapters after \appendix. */
function letters(n: number): string {
	let result = '';
	while (n > 0) {
		n--;
		result = String.fromCharCode(65 + (n % 26)) + result;
		n = Math.floor(n / 26);
	}
	return result;
}

/** The counters of the divisions while a document is read. */
class Counters {
	private readonly values = new Map<StructureKind, number>();
	private appendix = false;
	/** False in the front and back matter of a book, where chapters are not numbered. */
	numbered = true;
	/** Whether the document has chapters, which decides what a section's number starts with. */
	hasChapters = false;

	startAppendix(): void {
		this.appendix = true;
		const top: StructureKind = this.hasChapters ? 'chapter' : 'section';
		for (const kind of DIVISIONS.slice(DIVISIONS.indexOf(top))) {
			this.values.set(kind, 0);
		}
	}

	/** Steps the counter of `kind`, sets the lower ones to 0, and gives the number LaTeX prints. */
	step(kind: StructureKind): string {
		if (kind === 'part') {
			const n = (this.values.get('part') ?? 0) + 1;
			this.values.set('part', n);
			return roman(n);
		}
		const index = DIVISIONS.indexOf(kind);
		this.values.set(kind, (this.values.get(kind) ?? 0) + 1);
		for (const lower of DIVISIONS.slice(index + 1)) {
			this.values.set(lower, 0);
		}
		const top: StructureKind = this.hasChapters ? 'chapter' : 'section';
		const levels = DIVISIONS.slice(DIVISIONS.indexOf(top), index + 1);
		if (levels.length === 0 || kind === 'paragraph') {
			return '';
		}
		return levels.map((level, i) => {
			const value = this.values.get(level) ?? 0;
			return i === 0 && this.appendix ? letters(value) : String(value);
		}).join('.');
	}
}

/** The file named by \input or \include, from the folder of the root document, with .tex added when it has none. */
function includedFile(name: string, rootFolder: string): string {
	const file = path.isAbsolute(name) ? name : path.join(rootFolder, name.trim());
	return path.extname(file) ? file : `${file}.tex`;
}

/**
 * The structure of the document whose root file is `root`, its text read by `read`: the divisions nested by their level,
 * and the figures and tables under the division they are in.
 */
export function documentStructure(root: string, read: ReadText): IStructureEntry[] {
	const counters = new Counters();
	const rootText = read(root) ?? '';
	counters.hasChapters = /\\chapter\b/.test(rootText) || /\\documentclass(\[[^\]]*\])?\{(book|report|memoir|scrbook|scrreprt)\}/.test(rootText) || /style=tufte/.test(rootText);
	const top: IStructureEntry[] = [];
	const stack: IStructureEntry[] = [];
	const rootFolder = path.dirname(root);

	const add = (entry: IStructureEntry) => {
		const level = DIVISIONS.indexOf(entry.kind);
		if (level >= 0) {
			while (stack.length && DIVISIONS.indexOf(stack[stack.length - 1].kind) >= level) {
				stack.pop();
			}
		}
		(stack.length ? stack[stack.length - 1].children : top).push(entry);
		if (level >= 0) {
			stack.push(entry);
		}
	};

	const readFile = (file: string, text: string, depth: number) => {
		const lines = text.split(/\r?\n/).map(withoutComment);
		const joined = lines.join('\n');
		// The start of each line in the joined text, to give each match its line
		const starts: number[] = [];
		let offset = 0;
		for (const line of lines) {
			starts.push(offset);
			offset += line.length + 1;
		}
		const lineOf = (index: number) => {
			let low = 0;
			let high = starts.length - 1;
			while (low < high) {
				const middle = (low + high + 1) >> 1;
				if (starts[middle] <= index) {
					low = middle;
				} else {
					high = middle - 1;
				}
			}
			return low;
		};

		// The float being read, waiting for its caption
		let float: { kind: StructureKind; line: number; title: string } | undefined;
		const pattern = new RegExp(COMMAND.source, 'g');
		let match: RegExpExecArray | null;
		while ((match = pattern.exec(joined)) !== null) {
			const command = match.groups?.command ?? '';
			const starred = Boolean(match.groups?.star);
			const after = match.index + match[0].length;
			switch (command) {
				case 'appendix':
					counters.startAppendix();
					break;
				case 'frontmatter':
				case 'backmatter':
					counters.numbered = false;
					break;
				case 'mainmatter':
					counters.numbered = true;
					break;
				case 'input':
				case 'include':
				case 'subfile': {
					const group = braced(joined, skipOptional(joined, after));
					if (group && depth < MAXIMUM_DEPTH) {
						const child = includedFile(group.content, rootFolder);
						const childText = read(child);
						if (childText !== undefined) {
							readFile(child, childText, depth + 1);
						}
					}
					break;
				}
				case 'begin': {
					const group = braced(joined, after);
					const kind = group && FLOATS[group.content];
					if (group && kind) {
						float = { kind, line: lineOf(match.index), title: '' };
					}
					break;
				}
				case 'caption': {
					const group = braced(joined, skipOptional(joined, after));
					if (group && float && !float.title) {
						float.title = plainTitle(group.content);
					}
					break;
				}
				case 'end': {
					const group = braced(joined, after);
					if (group && FLOATS[group.content] && float) {
						add({ kind: float.kind, title: float.title, number: '', file, line: float.line, children: [] });
						float = undefined;
					}
					break;
				}
				default: {
					const kind = command as StructureKind;
					const group = braced(joined, skipOptional(joined, after));
					if (!group) {
						break;
					}
					const number = !starred && counters.numbered ? counters.step(kind) : '';
					add({ kind, title: plainTitle(group.content), number, file, line: lineOf(match.index), children: [] });
					pattern.lastIndex = group.end;
				}
			}
		}
	};

	readFile(root, rootText, 0);
	return top;
}

/** The files of the document whose root file is `root`: the root, then each file it brings in with \\input, \\include or \\subfile, in order. */
export function documentFiles(root: string, read: ReadText): string[] {
	const files: string[] = [];
	const rootFolder = path.dirname(root);
	const visit = (file: string, depth: number) => {
		const text = read(file);
		if (text === undefined || files.includes(file)) {
			return;
		}
		files.push(file);
		const joined = text.split(/\r?\n/).map(withoutComment).join('\n');
		const pattern = /\\(?:input|include|subfile)\b/g;
		let match: RegExpExecArray | null;
		while ((match = pattern.exec(joined)) !== null) {
			const group = braced(joined, skipOptional(joined, match.index + match[0].length));
			if (group && depth < MAXIMUM_DEPTH) {
				visit(includedFile(group.content, rootFolder), depth + 1);
			}
		}
	};
	visit(root, 0);
	return files;
}

/** The root file of the document that `file` belongs to: the file a `% !TEX root = ...` line on its first lines names, or the file itself. */
export function rootFile(file: string, text: string): string {
	const head = text.split(/\r?\n/, 20).join('\n');
	const magic = /^%\s*!\s*TEX\s+root\s*=\s*(?<root>.+?)\s*$/im.exec(head);
	const named = magic?.groups?.root;
	return named ? path.resolve(path.dirname(file), named) : file;
}
