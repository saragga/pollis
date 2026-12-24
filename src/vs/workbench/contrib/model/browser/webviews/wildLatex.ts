/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The LaTeX of a Wild panel's text beyond its formulas: the numbers of its equations, its theorems, and the references
// to both. Equations are numbered as LaTeX numbers them: those of `equation`, `align`, `gather`, `multline` and the like,
// a number for each line that is not \nonumber, but not those of `equation*`, nor of $$...$$, unless it has a \tag, a
// \label or, as in Quarto, an id, {#eq-x}. The numbers are text of the page, not of the formulas, so that a formula
// typeset once stays right when those before it change: Tectonic says only at what height each goes (math_tools.jl).

import { localize } from '../../../../../nls.js';
import { ITheoremKind, latexDashes } from '../common/theorems.js';
import { htmlEsc } from './scaffoldShared.js';

/** The number of an equation, as it is read, `(3)`, and the id of its element in the page. */
interface IEquationNumber {
	readonly text: string;
	readonly id: string;
}

/**
 * A formula of a Wild panel's text: its LaTeX, and whether it is displayed, on a line of its own, or within a line.
 * With `numbers`, it is numbered; with `marks`, each number has its line, whose height comes with the SVG.
 */
export interface IWildFormula {
	readonly tex: string;
	readonly display: boolean;
	readonly numbers?: readonly IEquationNumber[];
	readonly marks?: boolean;
}

/** What a label names: `Equation` or `Theorem`, its number, and the id of its element in the page. */
interface ILabelled {
	readonly kind: string;
	readonly number: string;
	readonly id: string;
}

/** A reference in the text: the labels it names, how it writes them, and its source, shown when the page has no such label. */
interface IReference {
	readonly labels: readonly string[];
	readonly form: 'number' | 'brackets' | 'named';
	readonly source: string;
}

/** The environments of amsmath with a number for each line, and those with one number. */
const NUMBERED_LINES = /^(?:align|alignat|flalign|gather|eqnarray)$/;
const NUMBERED_ONCE = /^(?:equation|multline)$/;

/** The labels of LaTeX or Quarto in a piece of a formula. */
function labelsIn(tex: string): string[] {
	return [...tex.matchAll(/\\label\{(?<label>[^}]*)\}/g)].map(label => label.groups!.label);
}

/** The lines of an environment, between the `\\` that are in no brace or environment of its own; a last line that is empty is none. */
function environmentLines(body: string): string[] {
	const lines: string[] = [];
	let depth = 0;
	let start = 0;
	for (const token of body.matchAll(/\\\\|\\begin\{|\\end\{|\\[{}]|[{}]/g)) {
		switch (token[0]) {
			case '\\\\':
				if (depth === 0) {
					lines.push(body.slice(start, token.index));
					start = token.index + 2;
				}
				break;
			// The brace of \begin{ and \end{ closes on its own
			case '\\begin{': depth += 2; break;
			case '\\end{': break;
			case '{': depth++; break;
			case '}': depth--; break;
		}
	}
	const last = body.slice(start);
	return last.trim() ? [...lines, last] : lines;
}

/** The text of a Wild panel's page as it is read, in the order of the page: its formulas, theorems, labels and references. */
export class WildTexts {
	/** The formulas, by their places. */
	readonly formulas: IWildFormula[] = [];
	/** The HTML of the theorems, by their places. */
	readonly theorems: string[] = [];
	/** The TikZ libraries and styles given before a drawing, for all the drawings after them. */
	readonly drawingSetup: string[] = [];
	/** How many theorems the text being read is in: only there is LaTeX's own markup, as \emph, read. */
	theoremDepth = 0;
	private readonly references: IReference[] = [];
	private readonly labels = new Map<string, ILabelled>();
	private readonly counts = new Map<string, number>();
	private equations = 0;
	private elements = 0;

	/** Adds the formula within a line `tex`: its place. */
	addInline(tex: string): number {
		return this.formulas.push({ tex, display: false }) - 1;
	}

	/** Adds the displayed formula `tex`, numbered as LaTeX would, `id` its Quarto id: its place. */
	addDisplayed(tex: string, id?: string): number {
		const environment = /^\\begin\{(?<name>[a-z]+)(?<star>\*?)\}(?<body>[\s\S]*)\\end\{\k<name>\k<star>\}$/.exec(tex.trim())?.groups;
		const own = environment && (NUMBERED_LINES.test(environment.name) || NUMBERED_ONCE.test(environment.name)) ? environment : undefined;
		const lines = own && NUMBERED_LINES.test(own.name) ? environmentLines(own.name === 'alignat' ? own.body.replace(/^\s*\{[^}]*\}/, '') : own.body) : [own ? own.body : tex];
		const numbers = lines.flatMap((line, index) => this.equationNumber(line, own ? !own.star : false, index === lines.length - 1 ? id : undefined));
		const bare = tex.trim().replace(/\\label\{[^}]*\}/g, '');
		if (!numbers.length) {
			return this.formulas.push({ tex: bare, display: true }) - 1;
		}
		if (!own || own.name === 'equation') {
			// One line, or a block of lines with one number: the formula alone, its number beside it
			const body = (own ? own.body : bare).replace(/\\label\{[^}]*\}|\\(?:nonumber|notag)(?![A-Za-z])/g, '').replace(/\\tag\*?\{[^}]*\}/g, '').replace(/\\(?<end>begin|end)\{split\}/g, '\\$<end>{aligned}');
			return this.formulas.push({ tex: body.trim(), display: true, numbers }) - 1;
		}
		return this.formulas.push({ tex: bare.replace(/\\tag\*?\{[^}]*\}/g, '\\tag{1}'), display: true, numbers, marks: true }) - 1;
	}

	/** The number of a line of an equation: its \tag, or the next one, when its environment numbers it or it has a label; its labels name it. */
	private equationNumber(line: string, numbered: boolean, id: string | undefined): IEquationNumber[] {
		const tag = /\\tag(?<star>\*?)\{(?<text>[^}]*)\}/.exec(line)?.groups;
		const labels = [...labelsIn(line), ...(id ? [id] : [])];
		if (!tag && (/\\(?:nonumber|notag)(?![A-Za-z])/.test(line) || !(numbered || labels.length))) {
			return [];
		}
		const number = tag ? tag.text.replace(/\$/g, '') : String(++this.equations);
		const element = this.nextElement();
		for (const label of labels) {
			this.labels.set(label, { kind: localize('wildLatex.equation', "Equation"), number, id: element });
		}
		return [{ text: tag?.star ? number : `(${number})`, id: element }];
	}

	/** The number of a theorem of the kind `kind`, none when it is not numbered, and the id of its element, which `label` names. */
	addTheorem(kind: ITheoremKind & { readonly key: string }, label: string | undefined): { readonly number: string; readonly id: string } {
		const id = this.nextElement();
		let number = '';
		if (!kind.unnumbered) {
			const count = (this.counts.get(kind.key) ?? 0) + 1;
			this.counts.set(kind.key, count);
			number = String(count);
		}
		if (label) {
			this.labels.set(label, { kind: kind.name, number, id });
		}
		return { number, id };
	}

	private nextElement(): string {
		return `wild-labelled-${++this.elements}`;
	}

	/** The text outside code and formulas with its references replaced by marks: \ref, \eqref, \cref and \autoref, and Quarto's @eq-x and @thm-x. */
	markReferences(text: string): string {
		const mark = (labels: readonly string[], form: IReference['form'], source: string) => `pollisreference${this.references.push({ labels, form, source }) - 1}x`;
		return text
			.replace(/\\(?<command>eqref|ref|[cC]ref|autoref)\{(?<labels>[^}]+)\}/g, (source, command: string, labels: string) =>
				mark(labels.split(',').map(label => label.trim()), command === 'eqref' ? 'brackets' : command === 'ref' ? 'number' : 'named', source))
			.replace(/(?<![\w@/.])(?<open>\[?)@(?<label>(?:eq|thm|lem|cor|prp|cnj|def|exm|exr|rem)-[\w-]*\w)(?<close>\]?)/g, (source, open: string, label: string, close: string) =>
				open && close ? mark([label], 'named', source) : `${open}${mark([label], 'named', `@${label}`)}${close}`);
	}

	/** The HTML of the page with its references written, each a link to what it names: once all the text is read, as a reference may come before its label. */
	withReferences(html: string): string {
		return html.replace(/pollisreference(?<index>\d+)x/g, (all, index: string) => {
			const reference = this.references[Number(index)];
			if (!reference) {
				return all;
			}
			const links = reference.labels.map(label => {
				const labelled = this.labels.get(label);
				if (!labelled) {
					return undefined;
				}
				const text = reference.form === 'brackets' ? `(${labelled.number})` : reference.form === 'number' && labelled.number ? labelled.number : `${labelled.kind} ${labelled.number}`.trim();
				return `<a href="#" class="wild-reference" data-labelled="${labelled.id}">${htmlEsc(text)}</a>`;
			});
			return links.includes(undefined) ? `<code>${htmlEsc(reference.source)}</code>` : links.join(', ');
		});
	}
}

/** The LaTeX markup of a theorem's text outside its formulas, as Markdown: \emph, \textit, \textbf and \texttt, and its dashes. */
export function latexMarkup(text: string): string {
	return latexDashes(text)
		.replace(/\\(?:emph|textit)\{(?<text>[^{}]*)\}/g, '*$<text>*')
		.replace(/\\textbf\{(?<text>[^{}]*)\}/g, '**$<text>**')
		.replace(/\\texttt\{(?<text>[^{}`]*)\}/g, '`$<text>`');
}

/** The lists of a theorem's text, \begin{enumerate} or {itemize}, as Markdown's. */
export function latexLists(text: string): string {
	const open: { readonly numbered: boolean; count: number }[] = [];
	return text.split('\n').flatMap(line => {
		if (/^\s*\\begin\{(?:enumerate|itemize)\}/.test(line)) {
			open.push({ numbered: /\{enumerate\}/.test(line), count: 0 });
			return open.length === 1 ? [''] : [];
		}
		if (open.length && /^\s*\\end\{(?:enumerate|itemize)\}/.test(line)) {
			open.pop();
			return open.length ? [] : [''];
		}
		const item = open.length ? /^\s*\\item(?:\[(?<label>[^\]]*)\])?\s*(?<text>.*)$/.exec(line)?.groups : undefined;
		if (!item) {
			return [open.length ? `${'   '.repeat(open.length)}${line.trim()}` : line];
		}
		const list = open[open.length - 1];
		return [`${'   '.repeat(open.length - 1)}${list.numbered && !item.label ? `${++list.count}.` : '-'} ${item.label ? `${item.label} ` : ''}${item.text}`];
	}).join('\n');
}
