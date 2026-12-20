/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// SyncTeX: from a line of a .tex file to its place in the PDF, and from a place in the PDF back to its line, read
// from the SyncTeX file Tectonic writes beside the PDF (name.synctex.gz). Ported from LaTeX Workshop
// (src/locate/synctex/worker.ts and src/locate/synctex.ts), whose parser is synctex-js (src/locate/synctex/synctexjs.ts):
//
//   LaTeX Workshop, The MIT License (MIT), Copyright (c) 2016 James Yu
//   https://github.com/James-Yu/LaTeX-Workshop
//   synctex-js, MIT License, Copyright (c) 2018 Thomas Durieux
//   https://github.com/tdurieux/synctex-js
//
//   Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
//   documentation files (the "Software"), to deal in the Software without restriction, including without limitation
//   the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and
//   to permit persons to whom the Software is furnished to do so, subject to the following conditions:
//
//   The above copyright notice and this permission notice shall be included in all copies or substantial portions of
//   the Software.
//
//   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO
//   THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
//   AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF
//   CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS
//   IN THE SOFTWARE.
//
// What differs from LaTeX Workshop: LaTeX Workshop runs the synctex program when it is installed and falls back to
// this parser; Tectonic has no synctex program, so the parser is the only route. The Unit and Magnification of the
// file are applied (LaTeX Workshop assumes 1 and 1000, the values Tectonic writes). File names are read as UTF-8,
// which XeTeX writes, so the decoding of other encodings with iconv-lite is left out. A parsed file is kept until
// the SyncTeX file changes on the disk.

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as zlib from 'node:zlib';

/** Scaled points in a big point (1/72 inch), the unit of PDF coordinates. */
const SCALED_POINTS_PER_BIG_POINT = 65781.76;

/** An input file of the SyncTeX file. */
interface IInputFile {
	readonly path: string;
}

/** A box or an element of a page: its kind, the line of the source it comes from and its place, in big points. */
interface IBlock {
	/** `vertical` or `horizontal` for a box; for an element its letter: `x` a character, `k` a kern, `g` glue, `$` maths, `r` a rule. */
	readonly type: string;
	readonly parent: IBlock | IPage;
	readonly file: IInputFile;
	readonly line: number;
	readonly left: number;
	readonly bottom: number;
	readonly width: number | undefined;
	readonly height: number;
	/** The boxes inside a box; undefined for an element. */
	readonly blocks?: IBlock[];
	/** The elements inside a box; undefined for an element. */
	readonly elements?: IBlock[];
	readonly page: number;
}

/** A page of the PDF. */
interface IPage {
	readonly page: number;
	readonly blocks: IBlock[];
}

/** A parsed SyncTeX file: its offset, and the elements of each line of each input file, by page. */
interface ISyncObject {
	readonly offset: { readonly x: number; readonly y: number };
	readonly blockNumberLine: Map<string, Map<number, Map<number, IBlock[]>>>;
}

/** A place in the PDF: its page (from 1) and a point of it, in big points from its top left corner. */
export interface IPdfPlace {
	readonly page: number;
	readonly x: number;
	readonly y: number;
}

/** A place in the source: the file and its line, from 1. */
export interface ISourcePlace {
	readonly file: string;
	readonly line: number;
}

function isBlock(element: IBlock | IPage): element is IBlock {
	return (element as IBlock).parent !== undefined;
}

/** Parses the text of a SyncTeX file (synctex-js's parseSyncTex). */
function parseSyncTex(body: string): ISyncObject {
	let factor = 1 / SCALED_POINTS_PER_BIG_POINT;
	const offset = { x: 0, y: 0 };
	const blockNumberLine = new Map<string, Map<number, Map<number, IBlock[]>>>();
	const files = new Map<string, IInputFile>();
	let currentPage: IPage | undefined;
	let currentElement: IBlock | IPage | undefined;
	let unit = 1;
	let magnification = 1000;

	const inputPattern = /^Input:(?<tag>[0-9]+):(?<path>.+)$/;
	const unitPattern = /^Unit:(?<value>[0-9]+)$/;
	const magnificationPattern = /^Magnification:(?<value>[0-9]+)$/;
	const offsetPattern = /^(?<axis>X|Y) Offset:(?<value>-?[0-9]+)$/;
	const openPagePattern = /^\{(?<page>[0-9]+)$/;
	const closePagePattern = /^\}(?<page>[0-9]+)$/;
	const verticalBlockPattern = /^\[(?<tag>[0-9]+),(?<line>[0-9]+):(?<left>-?[0-9]+),(?<bottom>-?[0-9]+):(?<width>-?[0-9]+),(?<height>-?[0-9]+),(?<depth>-?[0-9]+)/;
	const closeVerticalBlockPattern = /\]$/;
	const horizontalBlockPattern = /^\((?<tag>[0-9]+),(?<line>[0-9]+):(?<left>-?[0-9]+),(?<bottom>-?[0-9]+):(?<width>-?[0-9]+),(?<height>-?[0-9]+),(?<depth>-?[0-9]+)/;
	const closeHorizontalBlockPattern = /\)$/;
	const elementPattern = /^(?<type>.)(?<tag>[0-9]+),(?<line>[0-9]+):(?<left>-?[0-9]+),(?<bottom>-?[0-9]+)(:(?<width>-?[0-9]+))?/;

	// Coordinates after the preamble's Unit and Magnification
	const scaled = (value: string) => Number(value) * factor;

	const lines = body.split('\n');
	for (let i = 1; i < lines.length; i++) {
		const line = lines[i];
		let match: RegExpMatchArray | null;

		if ((match = line.match(inputPattern)) && match.groups) {
			files.set(match.groups.tag, { path: match.groups.path });
			continue;
		}
		if ((match = line.match(unitPattern)) && match.groups) {
			unit = Number(match.groups.value);
			factor = unit * magnification / 1000 / SCALED_POINTS_PER_BIG_POINT;
			continue;
		}
		if ((match = line.match(magnificationPattern)) && match.groups) {
			magnification = Number(match.groups.value);
			factor = unit * magnification / 1000 / SCALED_POINTS_PER_BIG_POINT;
			continue;
		}
		if ((match = line.match(offsetPattern)) && match.groups) {
			if (match.groups.axis === 'X') {
				offset.x = scaled(match.groups.value);
			} else {
				offset.y = scaled(match.groups.value);
			}
			continue;
		}
		if ((match = line.match(openPagePattern)) && match.groups) {
			currentPage = { page: parseInt(match.groups.page), blocks: [] };
			currentElement = currentPage;
			continue;
		}
		if ((match = line.match(closePagePattern)) && currentPage !== undefined) {
			currentPage = undefined;
			continue;
		}
		const box = line.match(verticalBlockPattern) ?? line.match(horizontalBlockPattern);
		if (box?.groups) {
			if (currentPage === undefined || currentElement === undefined) {
				continue;
			}
			const block: IBlock = {
				type: line.startsWith('[') ? 'vertical' : 'horizontal',
				parent: currentElement,
				file: files.get(box.groups.tag) ?? { path: '' },
				line: parseInt(box.groups.line),
				left: scaled(box.groups.left),
				bottom: scaled(box.groups.bottom),
				width: scaled(box.groups.width),
				height: scaled(box.groups.height),
				blocks: [],
				elements: [],
				page: currentPage.page,
			};
			currentElement = block;
			continue;
		}
		if (closeVerticalBlockPattern.test(line) || closeHorizontalBlockPattern.test(line)) {
			if (currentElement !== undefined && isBlock(currentElement)) {
				const parent = currentElement.parent;
				if (isBlock(parent)) {
					parent.blocks?.push(currentElement);
				} else {
					parent.blocks.push(currentElement);
				}
				currentElement = parent;
			}
			continue;
		}
		if ((match = line.match(elementPattern)) && match.groups) {
			if (currentPage === undefined || currentElement === undefined || !isBlock(currentElement)) {
				continue;
			}
			const file = files.get(match.groups.tag);
			if (file === undefined) {
				continue;
			}
			const lineNumber = parseInt(match.groups.line);
			const element: IBlock = {
				type: match.groups.type,
				parent: currentElement,
				file,
				line: lineNumber,
				left: scaled(match.groups.left),
				bottom: scaled(match.groups.bottom),
				height: currentElement.height,
				width: match.groups.width ? scaled(match.groups.width) : undefined,
				page: currentPage.page,
			};
			let byLine = blockNumberLine.get(file.path);
			if (!byLine) {
				blockNumberLine.set(file.path, byLine = new Map());
			}
			let byPage = byLine.get(lineNumber);
			if (!byPage) {
				byLine.set(lineNumber, byPage = new Map());
			}
			let onPage = byPage.get(element.page);
			if (!onPage) {
				byPage.set(element.page, onPage = []);
			}
			onPage.push(element);
			currentElement.elements?.push(element);
		}
	}
	return { offset, blockNumberLine };
}

/** A rectangle of a page, in big points from its top left corner. */
class Rectangle {
	constructor(readonly top: number, readonly bottom: number, readonly left: number, readonly right: number) { }

	include(other: Rectangle): boolean {
		return this.left <= other.left && this.right >= other.right && this.bottom >= other.bottom && this.top <= other.top;
	}

	distanceFromCenter(x: number, y: number): number {
		return Math.sqrt(Math.pow((this.left + this.right) / 2 - x, 2) + Math.pow((this.bottom + this.top) / 2 - y, 2));
	}

	/** The rectangle of one element. */
	static of(block: IBlock): Rectangle {
		return new Rectangle(block.bottom - block.height, block.bottom, block.left, block.width ? block.left + block.width : block.left);
	}

	/** The rectangle around elements, skipping boxes, kerns and rules (as synctex_parser.c does). */
	static around(blocks: readonly IBlock[]): Rectangle {
		let top = 2e16;
		let bottom = 0;
		let left = 2e16;
		let right = 0;
		for (const block of blocks) {
			if (block.elements !== undefined || block.type === 'k' || block.type === 'r') {
				continue;
			}
			bottom = Math.max(block.bottom, bottom);
			top = Math.min(block.bottom - block.height, top);
			left = Math.min(block.left, left);
			if (block.width !== undefined) {
				right = Math.max(block.left + block.width, right);
			}
		}
		return new Rectangle(top, bottom, left, right);
	}
}

/** The SyncTeX file of a PDF, `name.synctex.gz` or `name.synctex` beside it; undefined when there is none. */
export function synctexFileOf(pdf: string): string | undefined {
	const base = pdf.slice(0, -path.extname(pdf).length);
	return [`${base}.synctex.gz`, `${base}.synctex`].find(file => fs.existsSync(file));
}

/** The parsed SyncTeX files, each with the time it was changed when it was read. */
const parsed = new Map<string, { readonly mtime: number; readonly object: ISyncObject }>();

/** The parsed SyncTeX file of a PDF, read again only when it has changed; undefined when there is none. */
function syncObjectOf(pdf: string): ISyncObject | undefined {
	const file = synctexFileOf(pdf);
	if (!file) {
		return undefined;
	}
	const mtime = fs.statSync(file).mtimeMs;
	const known = parsed.get(file);
	if (known && known.mtime === mtime) {
		return known.object;
	}
	const bytes = fs.readFileSync(file);
	const text = (file.endsWith('.gz') ? zlib.gunzipSync(bytes) : bytes).toString('utf8');
	const object = parseSyncTex(text);
	parsed.set(file, { mtime, object });
	return object;
}

/** Whether two paths name the same file, links followed. */
function samePath(a: string, b: string): boolean {
	try {
		return fs.realpathSync(a) === fs.realpathSync(b);
	} catch {
		return path.resolve(a) === path.resolve(b);
	}
}

/** The name the SyncTeX file gives a source file: relative to the PDF's folder or absolute. */
function inputNameOf(object: ISyncObject, file: string, pdf: string): string | undefined {
	const folder = path.dirname(pdf);
	for (const name of object.blockNumberLine.keys()) {
		if (samePath(path.resolve(folder, name), file)) {
			return name;
		}
	}
	return undefined;
}

/** The elements of a line on the first page it is on. */
function blocksOf(byPage: Map<number, IBlock[]>): IBlock[] {
	const first = [...byPage.keys()].sort((a, b) => a - b)[0];
	return first === undefined ? [] : byPage.get(first) ?? [];
}

/**
 * The place in the PDF of line `line` (from 1) of `file`: where the elements of that line are, or between the
 * nearest lines before and after it that have elements (LaTeX Workshop's syncTeXToPDF). Undefined when the PDF has
 * no SyncTeX file or the file is not in it.
 */
export function toPdf(file: string, line: number, pdf: string): IPdfPlace | undefined {
	const object = syncObjectOf(pdf);
	const name = object && inputNameOf(object, file, pdf);
	const byLine = name === undefined ? undefined : object?.blockNumberLine.get(name);
	if (!object || !byLine) {
		return undefined;
	}
	const lines = [...byLine.keys()].sort((a, b) => a - b);
	let i = lines.findIndex(known => known >= line);
	// After the last line with elements: the last one
	if (i === -1) {
		i = lines.length - 1;
	}
	if (i === 0 || lines[i] === line || lines[i] < line) {
		const blocks = blocksOf(byLine.get(lines[i])!);
		const rectangle = Rectangle.around(blocks);
		return { page: blocks[0].page, x: rectangle.left + object.offset.x, y: rectangle.bottom + object.offset.y };
	}
	const line0 = lines[i - 1];
	const line1 = lines[i];
	const rectangle0 = Rectangle.around(blocksOf(byLine.get(line0)!));
	const blocks1 = blocksOf(byLine.get(line1)!);
	const rectangle1 = Rectangle.around(blocks1);
	const bottom = rectangle0.bottom < rectangle1.bottom
		? rectangle0.bottom * (line1 - line) / (line1 - line0) + rectangle1.bottom * (line - line0) / (line1 - line0)
		: rectangle1.bottom;
	return { page: blocks1[0].page, x: rectangle1.left + object.offset.x, y: bottom + object.offset.y };
}

/**
 * The line of the source of a place in the PDF: that of the element whose rectangle holds the place most closely,
 * else of the nearest one (LaTeX Workshop's syncTeXToTeX). Undefined when the PDF has no SyncTeX file, or the file
 * it names is no longer on the disk.
 */
export function toSource(place: IPdfPlace, pdf: string): ISourcePlace | undefined {
	const object = syncObjectOf(pdf);
	if (!object) {
		return undefined;
	}
	const x = place.x - object.offset.x;
	const y = place.y - object.offset.y;
	let best: { name: string; line: number; distance: number; rectangle: Rectangle } | undefined;
	for (const [name, byLine] of object.blockNumberLine) {
		for (const [line, byPage] of byLine) {
			for (const block of byPage.get(place.page) ?? []) {
				if (block.elements !== undefined || block.type === 'k' || block.type === 'r') {
					continue;
				}
				const rectangle = Rectangle.of(block);
				const distance = rectangle.distanceFromCenter(x, y);
				if (!best || best.rectangle.include(rectangle) || (distance < best.distance && !rectangle.include(best.rectangle))) {
					best = { name, line, distance, rectangle };
				}
			}
		}
	}
	if (!best) {
		return undefined;
	}
	const file = path.resolve(path.dirname(pdf), best.name.replace(/(\r\n|\n|\r)/gm, ''));
	return fs.existsSync(file) ? { file, line: best.line } : undefined;
}

/** All the places where `find` starts in `source`. */
function indexes(source: string, find: string): number[] {
	const result: number[] = [];
	for (let i = 0; i < source.length; ++i) {
		if (source.substring(i, i + find.length) === find) {
			result.push(i);
		}
	}
	return result;
}

/**
 * The column of a line where the text clicked in the PDF is, from the text before and after the click, ever longer
 * pieces of them until one place fits best (LaTeX Workshop's getColumnBySurroundingText); undefined when none does.
 */
function columnBySurroundingText(line: string, before: string, after: string): number | undefined {
	let previous = new Map<number, number>();
	const best = (matches: Map<number, number>) => [...matches.entries()].reduce((a, b) => a[1] > b[1] ? a : b)[0];
	for (let length = 5; length <= Math.max(before.length, after.length); length++) {
		const columns: number[] = [];
		const textBefore = before.substring(before.length - length, before.length);
		const textAfter = after.substring(0, length);
		if (textBefore !== '') {
			columns.push(...indexes(line, textBefore).map(index => index + textBefore.length));
		}
		if (textAfter !== '') {
			columns.push(...indexes(line, textAfter));
		}
		const matches = new Map<number, number>();
		for (const column of columns) {
			matches.set(column, (matches.get(column) ?? 0) + 1);
		}
		const counts = [...matches.values()].sort();
		// Two places fit as well: longer pieces tell them apart
		if (counts.length > 1 && counts[0] === counts[1]) {
			previous = matches;
			continue;
		}
		if (counts.length >= 1) {
			return best(matches);
		}
		return previous.size ? best(previous) : undefined;
	}
	return undefined;
}

/**
 * The line (from 0) and column of the source where the text clicked is: on the line SyncTeX gives, else on the
 * line before or after it, else at the start of that line (LaTeX Workshop's getRowAndColumn).
 */
export function lineAndColumn(lines: readonly string[], row: number, before: string, after: string): [number, number] {
	for (const candidate of [row, row - 1, row + 1]) {
		if (candidate >= 0 && candidate < lines.length) {
			const column = columnBySurroundingText(lines[candidate], before, after);
			if (column !== undefined) {
				return [candidate, column];
			}
		}
	}
	return [row, 0];
}
