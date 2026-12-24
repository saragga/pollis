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
// \begin{name} ... \end{name}, on lines of its own. A drawing of TikZ, \begin{tikzpicture} or {tikzcd}, or a fence of
// ```tikz, is typeset as a displayed formula is; a theorem is a block of the page, its text Markdown as the rest. The
// numbers of equations and theorems, and the references to them, are those of wildLatex.ts.

import { sanitizeHtml } from '../../../../../base/browser/domSanitize.js';
import { marked } from '../../../../../base/common/marked/marked.js';
import { Schemas } from '../../../../../base/common/network.js';
import { latexDashes, theoremKind } from '../common/theorems.js';
import { htmlEsc } from './scaffoldShared.js';
import { IWildFormula, latexLists, latexMarkup, WildTexts } from './wildLatex.js';

/** The id of an equation of Quarto, after its closing `$$`: `{#eq-x}`. */
const QUARTO_EQUATION = /^[ \t]*\{#(?<id>eq-[\w-]+)[^}]*\}/;

/** The word that holds the place of the formula at `index` while marked reads the text: letters and digits, which it leaves as they are. */
function formulaMark(index: number): string {
	return `pollisformula${index}x`;
}

/** The inline formulas of a line outside code: each $...$ and $$...$$ replaced by its mark, the formula added to `texts`. */
function inlineFormulas(text: string, texts: WildTexts): string {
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
				const id = QUARTO_EQUATION.exec(text.slice(close + 2));
				out += text.slice(at, dollar) + formulaMark(texts.addDisplayed(text.slice(dollar + 2, close).trim(), id?.groups?.id));
				at = close + 2 + (id ? id[0].length : 0);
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
		const tex = text.slice(dollar + 1, close);
		// A reference between dollars is a reference
		out += text.slice(at, dollar) + (/^\\(?:eqref|ref)\{[^}]*\}$/.test(tex) ? tex : formulaMark(texts.addInline(tex)));
		at = close + 1;
	}
	return out + text.slice(at);
}

/** The inline formulas of lines of a paragraph, outside its spans of code (`...`), which stay as they are; a formula may go on to the next line. */
function lineFormulas(lines: string, texts: WildTexts): string {
	return lines.split(/(`+[^`]*`+)/).map((part, index) => {
		if (index % 2) {
			return part;
		}
		const text = texts.markReferences(inlineFormulas(part, texts));
		return texts.theoremDepth ? latexMarkup(text) : text;
	}).join('');
}

/** A line that sets up the drawings after it: the libraries and styles of TikZ, or its package, which is always loaded. */
const DRAWING_SETUP = /^\\(?:usetikzlibrary|usepgfplotslibrary|tikzset|pgfplotsset)\{.*\}$|^\\usepackage(?:\[[^\]]*\])?\{(?:tikz|tikz-cd|pgfplots)\}$/;

/** The LaTeX of a drawing, after the libraries and styles given before it. */
function drawing(tex: string, texts: WildTexts): string {
	return [...texts.drawingSetup, tex].join('\n');
}

/** The line on which the environment `name` that `lines[start]` opens ends, those of its name inside it counted; -1 when it does not. */
function environmentEnd(lines: readonly string[], start: number, name: string): number {
	const count = (line: string, mark: string) => line.split(mark).length - 1;
	let depth = 0;
	for (let index = start; index < lines.length; index++) {
		depth += count(lines[index], `\\begin{${name}}`) - count(lines[index], `\\end{${name}}`);
		if (depth <= 0) {
			return index;
		}
	}
	return -1;
}

/** Adds the theorem whose environment holds `body`, `[Name]\label{x}` and its text: its place in `texts`. */
function addTheorem(body: string, kind: NonNullable<ReturnType<typeof theoremKind>>, texts: WildTexts): number {
	const head = /^\s*(?:\[(?<name>(?:[^\]$]|\$[^$]*\$)*)\])?\s*(?:\\label\{(?<label>[^}]*)\})?/.exec(body)!;
	const { number, id } = texts.addTheorem(kind, head.groups?.label);
	const name = head.groups?.name?.trim();
	const title = `${kind.name}${number ? ` ${number}` : ''}`;
	// The name of a proof is its whole title: Proof of Theorem 1
	const nameHtml = name ? wildTitleHtml(latexDashes(name), texts) : '';
	const titleHtml = `<span class="wild-theorem-title">${!nameHtml ? `${htmlEsc(title)}.` : kind.key === 'proof' ? `${nameHtml}.` : `${htmlEsc(title)} <span class="wild-theorem-name">(${nameHtml})</span>.`}</span> `;
	const place = texts.theorems.push('') - 1;
	texts.theoremDepth++;
	const textHtml = wildMarkdownHtml(latexLists(body.slice(head[0].length)).trim(), texts).trim();
	texts.theoremDepth--;
	let html = textHtml.startsWith('<p>') ? `<p>${titleHtml}${textHtml.slice(3)}` : `<p>${titleHtml}</p>${textHtml}`;
	if (kind.key === 'proof') {
		const end = '<span class="wild-theorem-end">\u25a1</span>';
		html = html.endsWith('</p>') ? `${html.slice(0, -4)} ${end}</p>` : `${html}${end}`;
	}
	texts.theorems[place] = `<div class="wild-theorem${kind.italic ? ' wild-theorem-italic' : ''}${kind.key === 'proof' ? ' wild-theorem-proof' : ''}" id="${id}">${html}</div>`;
	return place;
}

/** The Markdown with its formulas replaced by their marks, each added to `texts`; fenced code left as it is. */
function markedFormulas(markdown: string, texts: WildTexts): string {
	const lines = markdown.replace(/\r\n/g, '\n').split('\n');
	const out: string[] = [];
	// The lines of the paragraph being read, whose inline formulas are found together, as one may go on to the next line
	let paragraph: string[] = [];
	const flush = () => {
		if (paragraph.length) {
			out.push(lineFormulas(paragraph.join('\n'), texts));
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
		const block = !!fence || (trimmed.startsWith('$$') && !/^\$\$.+\$\$$/.test(trimmed)) || /^\\begin\{[A-Za-z]+\*?\}/.test(trimmed) || DRAWING_SETUP.test(trimmed);
		if (block) {
			flush();
		}
		if (fence?.groups) {
			// A fenced block: ```math is a displayed formula, any other is code, left as it is
			const end = lines.findIndex((other, at) => at > index && other.trim().startsWith(fence.groups!.marks));
			const last = end < 0 ? lines.length : end;
			const body = lines.slice(index + 1, last).join('\n').trim();
			if (body && fence.groups.info === 'math') {
				out.push(indent + formulaMark(texts.addDisplayed(body)));
			} else if (/^\{?tikz\}?$/.test(fence.groups.info) && /\\begin\{tikz/.test(body)) {
				out.push('', indent + formulaMark(texts.addDisplayed(drawing(body, texts))), '');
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
					const after = lines[end].slice(lines[end].indexOf('$$') + 2);
					const id = QUARTO_EQUATION.exec(after);
					out.push(indent + formulaMark(texts.addDisplayed(body, id?.groups?.id)) + lineFormulas(after.slice(id ? id[0].length : 0), texts));
					index = end;
					continue;
				}
			}
		}
		// The libraries and styles of the drawings after them, not text
		if (DRAWING_SETUP.test(trimmed)) {
			if (!trimmed.startsWith('\\usepackage')) {
				texts.drawingSetup.push(trimmed);
			}
			continue;
		}
		// A LaTeX environment on lines of its own: a theorem, or a formula or drawing, displayed
		const environment = /^\\begin\{(?<name>[A-Za-z]+\*?)\}/.exec(trimmed);
		const end = environment?.groups ? environmentEnd(lines, index, environment.groups.name) : -1;
		if (environment?.groups && end >= 0) {
			const close = `\\end{${environment.groups.name}}`;
			const last = lines[end].lastIndexOf(close) + close.length;
			const body = [...lines.slice(index, end), lines[end].slice(0, last)].join('\n').trim();
			const kind = theoremKind(environment.groups.name);
			if (kind) {
				out.push('', `${indent}pollistheorem${addTheorem(body.slice(environment[0].length, -close.length), kind, texts)}x`, '');
			} else if (/^tikz/.test(environment.groups.name)) {
				out.push('', indent + formulaMark(texts.addDisplayed(drawing(body, texts))), '');
			} else {
				out.push(indent + formulaMark(texts.addDisplayed(body)));
			}
			const after = lines[end].slice(last);
			if (after.trim()) {
				paragraph.push(after);
			}
			index = end;
			continue;
		}
		paragraph.push(line);
	}
	flush();
	return out.join('\n');
}

/** The HTML of a formula not typeset (yet): its LaTeX source, marked with its place in the page's list of formulas, and its numbers beside it. */
function formulaHtml(formula: IWildFormula, index: number): string {
	const source = formula.display ? `$$${formula.tex}$$` : `$${formula.tex}$`;
	const html = `<span class="wild-math${formula.display ? ' wild-math-display' : ''}" data-formula="${index}"><code class="wild-math-source">${htmlEsc(source)}</code></span>`;
	return formula.numbers
		? `<span class="wild-equation">${html}<span class="wild-equation-numbers">${formula.numbers.map(number => `<span id="${number.id}">${htmlEsc(number.text)}</span>`).join('')}</span></span>`
		: html;
}

/** The HTML with the marks of the formulas and theorems that `texts` has after the first `from` replaced by their own. */
function filledHtml(html: string, texts: WildTexts, from: { readonly formulas: number; readonly theorems: number }): string {
	const formula = (all: string, index: string, displayed: boolean) => {
		const at = Number(index);
		return at >= from.formulas && texts.formulas[at] && (!displayed || texts.formulas[at].display) ? formulaHtml(texts.formulas[at], at) : all;
	};
	const theorem = (all: string, index: string) => Number(index) >= from.theorems ? texts.theorems[Number(index)] ?? all : all;
	return html
		.replace(/<p>\s*pollisformula(?<index>\d+)x\s*<\/p>/g, (all, index: string) => formula(all, index, true))
		.replace(/pollisformula(?<index>\d+)x/g, (all, index: string) => formula(all, index, false))
		.replace(/<p>\s*pollistheorem(?<index>\d+)x\s*<\/p>|pollistheorem(?<bare>\d+)x/g, (all, index?: string, bare?: string) => theorem(all, index ?? bare!));
}

/**
 * The HTML of the Markdown `markdown` of a Wild panel, sanitised, its formulas as their source, each marked with its
 * place in those of `texts`, to which they are added, and its images those of the web or held in the text itself
 * (`data:`), and its fold-out boxes, <details>, open when they say so; a displayed formula alone in its paragraph takes the paragraph's place, as a theorem does. Its references
 * stay marks, which `texts.withReferences` writes once the page is whole.
 */
export function wildMarkdownHtml(markdown: string, texts: WildTexts): string {
	const from = { formulas: texts.formulas.length, theorems: texts.theorems.length };
	const html = marked.parse(markedFormulas(markdown, texts), { async: false, gfm: true });
	const safe = sanitizeHtml(html, { allowedMediaProtocols: { override: [Schemas.http, Schemas.https, Schemas.data] }, allowRelativeLinkPaths: false, allowRelativeMediaPaths: false, allowedAttributes: { augment: ['open'] } }).toString();
	return filledHtml(safe, texts, from);
}

/** The HTML of a title of a Wild panel, a heading of its notebook, as plain text: its inline formulas as in its text, added to `texts`. */
export function wildTitleHtml(title: string, texts: WildTexts): string {
	const from = { formulas: texts.formulas.length, theorems: texts.theorems.length };
	return filledHtml(htmlEsc(texts.markReferences(inlineFormulas(title, texts))), texts, from);
}
