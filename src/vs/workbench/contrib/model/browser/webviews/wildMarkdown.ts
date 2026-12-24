/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The Markdown of a Wild panel as the HTML of its page: Markdown as marked reads it, the HTML sanitised, as a notebook
// can hold any, and the formulas set apart first, so that marked does not read their `_` and `*`, then put back as
// their LaTeX source, each marked with its place in the page's list of formulas, which the page fills with its SVG
// once Tectonic has typeset it (the Julia extension's math/, as the Markdown preview and the notebooks have them). A
// formula is found as there: $...$ within a line, not opened by a space nor closed after one, nor by a $ before a
// digit, as in $5; $$...$$, on one line or on lines of their own; a fence of ```math; and a LaTeX environment,
// \begin{name} ... \end{name}, on lines of its own.

import { sanitizeHtml } from '../../../../../base/browser/domSanitize.js';
import { marked } from '../../../../../base/common/marked/marked.js';
import { htmlEsc } from './scaffoldShared.js';

/** A formula of a Wild panel's text: its LaTeX, and whether it is displayed, on a line of its own, or within a line. */
export interface IWildFormula {
	readonly tex: string;
	readonly display: boolean;
}

/** The word that holds the place of the formula at `index` while marked reads the text: letters and digits, which it leaves as they are. */
function formulaMark(index: number): string {
	return `pollisformula${index}x`;
}

/** The inline formulas of a line outside code: each $...$ and $$...$$ replaced by its mark, the formula added to `formulas`. */
function inlineFormulas(text: string, formulas: IWildFormula[]): string {
	let out = '';
	let at = 0;
	while (at < text.length) {
		const dollar = text.indexOf('$', at);
		if (dollar < 0) {
			break;
		}
		// An escaped dollar is a dollar
		if (dollar > 0 && text[dollar - 1] === '\\') {
			out += text.slice(at, dollar + 1);
			at = dollar + 1;
			continue;
		}
		if (text[dollar + 1] === '$') {
			const close = text.indexOf('$$', dollar + 2);
			if (close > dollar + 2 && text.slice(dollar + 2, close).trim()) {
				out += text.slice(at, dollar) + formulaMark(formulas.push({ tex: text.slice(dollar + 2, close).trim(), display: true }) - 1);
				at = close + 2;
				continue;
			}
			out += text.slice(at, dollar + 2);
			at = dollar + 2;
			continue;
		}
		const first = text[dollar + 1];
		let close = -1;
		if (first && !/\s/.test(first)) {
			for (let end = text.indexOf('$', dollar + 1); end >= 0; end = text.indexOf('$', end + 1)) {
				if (text[end - 1] !== '\\' && !/\s/.test(text[end - 1]) && !/\d/.test(text[end + 1] ?? '')) {
					close = end;
					break;
				}
			}
		}
		if (close < 0) {
			out += text.slice(at, dollar + 1);
			at = dollar + 1;
			continue;
		}
		out += text.slice(at, dollar) + formulaMark(formulas.push({ tex: text.slice(dollar + 1, close), display: false }) - 1);
		at = close + 1;
	}
	return out + text.slice(at);
}

/** The inline formulas of lines of a paragraph, outside its spans of code (`...`), which stay as they are; a formula may go on to the next line. */
function lineFormulas(lines: string, formulas: IWildFormula[]): string {
	return lines.split(/(`+[^`]*`+)/).map((part, index) => index % 2 ? part : inlineFormulas(part, formulas)).join('');
}

/** The Markdown with its formulas replaced by their marks, each added to `formulas`; fenced code left as it is. */
function markedFormulas(markdown: string, formulas: IWildFormula[]): string {
	const lines = markdown.replace(/\r\n/g, '\n').split('\n');
	const out: string[] = [];
	// The lines of the paragraph being read, whose inline formulas are found together, as one may go on to the next line
	let paragraph: string[] = [];
	const flush = () => {
		if (paragraph.length) {
			out.push(lineFormulas(paragraph.join('\n'), formulas));
			paragraph = [];
		}
	};
	for (let index = 0; index < lines.length; index++) {
		const line = lines[index];
		if (!line.trim()) {
			flush();
			out.push(line);
			continue;
		}
		const indent = /^\s*/.exec(line)![0];
		const trimmed = line.trim();
		const fence = /^(?<marks>```+|~~~+)\s*(?<info>\S*)/.exec(trimmed);
		const block = !!fence || (trimmed.startsWith('$$') && !/^\$\$.+\$\$$/.test(trimmed)) || /^\\begin\{[A-Za-z]+\*?\}/.test(trimmed);
		if (block) {
			flush();
		}
		if (fence?.groups) {
			// A fenced block: ```math is a displayed formula, any other is code, left as it is
			const end = lines.findIndex((other, at) => at > index && other.trim().startsWith(fence.groups!.marks));
			const last = end < 0 ? lines.length : end;
			if (fence.groups.info === 'math') {
				out.push(indent + formulaMark(formulas.push({ tex: lines.slice(index + 1, last).join('\n').trim(), display: true }) - 1));
			} else {
				out.push(...lines.slice(index, last + 1));
			}
			index = last;
			continue;
		}
		// $$ on a line of its own, the formula on the lines up to the next $$
		if (trimmed.startsWith('$$') && !/^\$\$.+\$\$$/.test(trimmed)) {
			const end = lines.findIndex((other, at) => at > index && other.includes('$$'));
			if (end > index) {
				const body = [trimmed.slice(2), ...lines.slice(index + 1, end), lines[end].slice(0, lines[end].indexOf('$$'))].join('\n').trim();
				if (body) {
					out.push(indent + formulaMark(formulas.push({ tex: body, display: true }) - 1) + lineFormulas(lines[end].slice(lines[end].indexOf('$$') + 2), formulas));
					index = end;
					continue;
				}
			}
		}
		// A LaTeX environment on lines of its own, displayed
		const environment = /^\\begin\{(?<name>[A-Za-z]+\*?)\}/.exec(trimmed);
		if (environment?.groups) {
			const close = `\\end{${environment.groups.name}}`;
			const end = lines.findIndex((other, at) => at >= index && other.includes(close));
			if (end >= index) {
				const body = [...lines.slice(index, end), lines[end].slice(0, lines[end].indexOf(close) + close.length)].join('\n').trim();
				out.push(indent + formulaMark(formulas.push({ tex: body, display: true }) - 1));
				index = end;
				continue;
			}
		}
		paragraph.push(line);
	}
	flush();
	return out.join('\n');
}

/** The HTML of a formula not typeset (yet): its LaTeX source, marked with its place in the page's list of formulas. */
function formulaHtml(formula: IWildFormula, index: number): string {
	const source = formula.display ? `$$${formula.tex}$$` : `$${formula.tex}$`;
	return `<span class="wild-math${formula.display ? ' wild-math-display' : ''}" data-formula="${index}"><code class="wild-math-source">${htmlEsc(source)}</code></span>`;
}

/**
 * The HTML of the Markdown `markdown` of a Wild panel, sanitised, its formulas as their source, each marked with its
 * place in `formulas`, to which they are added; a displayed formula alone in its paragraph takes the paragraph's place.
 */
export function wildMarkdownHtml(markdown: string, formulas: IWildFormula[]): string {
	const from = formulas.length;
	const html = marked.parse(markedFormulas(markdown, formulas), { async: false, gfm: true });
	const safe = sanitizeHtml(html, { allowRelativeLinkPaths: false, allowRelativeMediaPaths: false }).toString();
	return safe
		.replace(/<p>\s*pollisformula(?<index>\d+)x\s*<\/p>/g, (all, index: string) => {
			const at = Number(index);
			return at >= from && formulas[at]?.display ? formulaHtml(formulas[at], at) : all;
		})
		.replace(/pollisformula(?<index>\d+)x/g, (all, index: string) => {
			const at = Number(index);
			return at >= from && formulas[at] ? formulaHtml(formulas[at], at) : all;
		});
}

/** The HTML of a title of a Wild panel, a heading of its notebook, as plain text: its inline formulas as in its text, added to `formulas`. */
export function wildTitleHtml(title: string, formulas: IWildFormula[]): string {
	const from = formulas.length;
	return htmlEsc(inlineFormulas(title, formulas)).replace(/pollisformula(?<index>\d+)x/g, (all, index: string) => {
		const at = Number(index);
		return at >= from && formulas[at] ? formulaHtml(formulas[at], at) : all;
	});
}
