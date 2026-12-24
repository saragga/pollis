/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The fold-out boxes of a panel's text: a title that opens the text under it, for a hint, a solution or a long note. In
// a notebook, in the TOML of a panel and in the notebook a panel opens as, a box is written as HTML has it, in the
// middle of the Markdown: <details>, <summary>its title</summary>, its text, </details>, with `open` in the first tag for
// one that starts open. PlutoUI's details(...), Quarto's collapsible callouts and Documenter's `!!! details` are made
// that by the readers of their notebooks. A box folds text: code that runs is shown under it.

import { localize } from '../../../../../nls.js';

/** A part of a text: Markdown as it is written, or a fold-out box, its title and its text without their tags. */
export type FoldPart = { readonly kind: 'text'; readonly text: string } | { readonly kind: 'fold'; readonly title: string; readonly text: string; readonly open: boolean };

/** The Markdown of the fold-out box titled `title`, HTML or plain text, that opens to `text`. */
export function foldOut(title: string, text: string, open = false): string {
	return `<details${open ? ' open' : ''}>\n<summary>${title.trim().replace(/\s*\n\s*/g, ' ')}</summary>\n\n${text.replace(/^(?:[ \t]*\n)+|\s+$/g, '')}\n\n</details>`;
}

/** A title in Markdown as HTML, in which Markdown is not read: its names in backticks as code, its italics, and without its marks of bold, as a title is bold. */
export function foldTitle(markdown: string): string {
	return markdown.replace(/^#{1,6}\s+/, '').split(/(`+[^`]+`+)/).map((part, index) => index % 2 ? `<code>${part.replace(/^`+|`+$/g, '').trim()}</code>` : part
		.replace(/\*\*(?<text>[^*]+)\*\*/g, '$<text>')
		.replace(/(?<![\p{L}\p{N}_*])(?<mark>[_*])(?<text>[^\s_*](?:[^_*]*[^\s_*])?)\k<mark>(?![\p{L}\p{N}_*])/gu, '<em>$<text></em>')).join('').trim();
}

/** `text` with its code, fenced or in backticks, blanked out, each character in its place. */
function withoutCode(text: string): string {
	return text.replace(/^(?<indent>[ \t]*(?:>[ \t]?)*)(?<fence>`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^[ \t]*(?:>[ \t]?)*\k<fence>[`~]*[ \t]*$|(?![\s\S]))|(?<!`)(?<ticks>`+)(?!`)[^\n]*?(?<!`)\k<ticks>(?!`)/gm, code => code.replace(/[^\n]/g, ' '));
}

/** Where the fold-out boxes of `text` start and end, those inside another not counted, nor one that is never closed. */
export function foldRanges(text: string): { readonly start: number; readonly end: number }[] {
	const ranges: { start: number; end: number }[] = [];
	const opened: number[] = [];
	for (const tag of withoutCode(text).matchAll(/<(?<close>\/?)details\b[^>]*>/gi)) {
		if (!tag.groups!.close) {
			opened.push(tag.index);
		} else if (opened.length) {
			const start = opened.pop()!;
			while (ranges.length && ranges[ranges.length - 1].start > start) {
				ranges.pop();
			}
			ranges.push({ start, end: tag.index + tag[0].length });
		}
	}
	return ranges;
}

/** `text` in parts: its fold-out boxes, and the texts between them, those with nothing in them left out. */
export function foldParts(text: string): FoldPart[] {
	const parts: FoldPart[] = [];
	const addText = (written: string) => {
		if (written.trim()) {
			parts.push({ kind: 'text', text: written });
		}
	};
	let at = 0;
	for (const { start, end } of foldRanges(text)) {
		addText(text.slice(at, start));
		// In a quote, its lines without the marks of the quote
		const lines = text.slice(start, end).split('\n');
		const written = (lines.length > 1 && lines.slice(1).every(line => /^\s*>/.test(line)) ? lines.map(line => line.replace(/^\s*>[ \t]?/, '')) : lines).join('\n');
		const box = /^<details\b(?<attributes>[^>]*)>\s*(?:<summary\b[^>]*>(?<title>[\s\S]*?)<\/summary\s*>)?(?<text>[\s\S]*)<\/details\s*>$/i.exec(written);
		parts.push({ kind: 'fold', title: box?.groups?.title?.trim() || localize('foldOuts.untitled', "Details"), text: (box?.groups?.text ?? '').replace(/^(?:[ \t]*\n)+|\s+$/g, ''), open: /\bopen\b/i.test(box?.groups?.attributes ?? '') });
		at = end;
	}
	addText(text.slice(at));
	return parts;
}

/** What the import says of the fold-out boxes with code in them. */
export function foldNotes(withCode: number): string[] {
	return !withCode ? [] : [withCode === 1
		? localize('foldOuts.code', "The code in a fold-out box is shown under it: a fold-out box holds text.")
		: localize('foldOuts.codes', "The code in {0} fold-out boxes is shown under them: a fold-out box holds text.", withCode)];
}

// ── PlutoUI's details(...) ──────────────────────────────────────────────────────────────────

/** A call of PlutoUI's `details`: its title and the texts in it, and what else is in it, widgets and code, as cells of their own. */
export interface IPlutoFoldOut {
	/** The box, or its title in bold when it holds no text. */
	readonly markdown: string;
	readonly codes: readonly string[];
}

/** The end of the string or character that `code[start]` opens, past its closing quote. */
function stringEnd(code: string, start: number): number {
	const quote = code.startsWith('"""', start) ? '"""' : code[start];
	for (let at = start + quote.length; at < code.length; at++) {
		if (code[at] === '\\') {
			at++;
		} else if (code.startsWith(quote, at)) {
			return at + quote.length;
		}
	}
	return code.length;
}

/** The place of the bracket that closes the one at `start`, brackets in strings and comments not counted; -1 when none does. */
export function closingBracket(code: string, start: number): number {
	let depth = 0;
	for (let at = start; at < code.length; at++) {
		if (code[at] === '"') {
			at = stringEnd(code, at) - 1;
		} else if (code[at] === '#') {
			const end = code.indexOf('\n', at);
			at = end < 0 ? code.length : end;
		} else if ('([{'.includes(code[at])) {
			depth++;
		} else if (')]}'.includes(code[at]) && --depth === 0) {
			return at;
		}
	}
	return -1;
}

/** The arguments between the brackets of a call or a vector: split at the commas and semicolons outside its brackets, strings and comments. */
function argumentsOf(code: string): string[] {
	const parts: string[] = [];
	let from = 0;
	for (let at = 0; at < code.length; at++) {
		if (code[at] === '"') {
			at = stringEnd(code, at) - 1;
		} else if (code[at] === '#') {
			const end = code.indexOf('\n', at);
			const last = end < 0 ? code.length : end;
			code = code.slice(0, at) + ' '.repeat(last - at) + code.slice(last);
		} else if ('([{'.includes(code[at])) {
			const end = closingBracket(code, at);
			at = end < 0 ? code.length : end;
		} else if (code[at] === ',' || code[at] === ';') {
			parts.push(code.slice(from, at));
			from = at + 1;
		}
	}
	return [...parts, code.slice(from)].map(part => part.trim()).filter(Boolean);
}

/** The lines of a string in triple quotes, as Julia reads them: without the indentation they share, that of the closing quotes included. */
function withoutIndent(text: string): string {
	const lines = text.replace(/^[ \t]*\n/, '').split('\n');
	const indents = lines.filter((line, index) => line.trim() || index === lines.length - 1).map(line => /^[ \t]*/.exec(line)![0]);
	const shared = indents.reduce((least, indent) => indent.length < least.length ? indent : least, indents[0] ?? '');
	return lines.map(line => line.startsWith(shared) ? line.slice(shared.length) : line.trimStart()).join('\n').trim();
}

/** The text of a string, of Markdown (`md"..."`) or of HTML (`html"..."`, `htl"..."`, `@htl("...")`) that shows no value; undefined for any other code. */
export function writtenText(code: string): string | undefined {
	const inner = /^@htl\(\s*(?<text>[\s\S]*?)\s*\)$/.exec(code)?.groups?.text ?? code;
	const literal = /^(?<kind>md|html|htl)?(?<quotes>"""|")/.exec(inner);
	if (!literal?.groups || stringEnd(inner, literal[0].length - literal.groups.quotes.length) !== inner.length) {
		return undefined;
	}
	const { kind, quotes } = literal.groups;
	const text = inner.slice(literal[0].length, -quotes.length);
	const markdown = kind === 'md';
	// A value, `$x` or `$(...)`; in Markdown, `$x^2$` is a formula
	const values = markdown ? text.replace(/```[\s\S]*?```|``[^`]+``|`[^`\n]+`|\\\$|\$\$[\s\S]*?\$\$/g, ' ').replace(/\$(?![\s$])(?:[^$\n]*[^$\s])\$(?![\p{L}(])/gu, ' ') : text.replace(/\\\$/g, ' ');
	if (kind !== 'html' && /\$[\p{L}_(]/u.test(values)) {
		return undefined;
	}
	const written = quotes === '"""' ? withoutIndent(text) : text;
	return (markdown || kind ? written.replace(/\\"/g, '"') : written.replace(/\\(?<character>["\\$nt])/g, (_, character: string) => character === 'n' ? '\n' : character === 't' ? '\t' : character)).trim();
}

/** The call of `details`, PlutoUI's, that is all of `code`, `details(title, contents; open)`, read; undefined for any other code. */
export function plutoFoldOut(code: string): IPlutoFoldOut | undefined {
	const call = /^(?:PlutoUI\.)?details\(/.exec(code.trim());
	const whole = code.trim().replace(/\s*;$/, '');
	if (!call || closingBracket(whole, call[0].length - 1) !== whole.length - 1) {
		return undefined;
	}
	const given = argumentsOf(whole.slice(call[0].length, -1));
	const positional = given.filter(argument => !/^open\s*(?:=(?!=)|$)/.test(argument));
	if (positional.length !== 2) {
		return undefined;
	}
	const [title, contents] = positional;
	const open = given.some(argument => /^open\s*=\s*true$/.test(argument));
	const holds = (brackets: string) => contents.startsWith(brackets[0]) && closingBracket(contents, 0) === contents.length - 1 && contents.endsWith(brackets[1]);
	const items = holds('[]') || (holds('()') && argumentsOf(contents.slice(1, -1)).length > 1) ? argumentsOf(contents.slice(1, -1)) : [contents];
	const texts: string[] = [];
	const codes: string[] = [];
	for (const item of items) {
		const text = writtenText(item);
		if (text !== undefined) {
			texts.push(text);
		} else {
			// `(@bind x Slider(1:10))`: its brackets are those of the vector
			codes.push(item.startsWith('(') && closingBracket(item, 0) === item.length - 1 ? item.slice(1, -1).trim() : item);
		}
	}
	const titleText = writtenText(title);
	if (titleText === undefined) {
		codes.unshift(title);
	}
	const boldTitle = (titleText ?? '').replace(/^#{1,6}\s+/, '').replace(/\*\*(?<text>[^*]+)\*\*/g, '$<text>').trim();
	const markdown = texts.some(text => text) ? foldOut(foldTitle(titleText ?? '') || localize('foldOuts.untitled', "Details"), texts.join('\n\n'), open)
		: boldTitle ? `**${boldTitle}**` : '';
	return { markdown, codes };
}

/** A function of the notebook that makes a box of its text, `hint(text) = details("Hint", text)`: its name, and the code of its call with `contents`. */
export function plutoFoldMaker(code: string): { readonly name: string; readonly call: (contents: string) => string } | undefined {
	const made = /^(?<name>[A-Za-z_]\w*!?)\(\s*(?<parameter>[A-Za-z_]\w*)\s*\)\s*=\s*(?<before>(?:PlutoUI\.)?details\(\s*"(?:[^"\\]|\\.)*"\s*,\s*)\k<parameter>(?<after>\s*(?:[;,]\s*open\s*=\s*(?:true|false)\s*)?\))$/.exec(code.trim());
	return made?.groups ? { name: made.groups.name, call: contents => `${made.groups!.before}${contents}${made.groups!.after}` } : undefined;
}
