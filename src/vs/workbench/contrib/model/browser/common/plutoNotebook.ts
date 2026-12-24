/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// A Pluto notebook read as the cells of a Jupyter notebook, for Import a Notebook as a Panel (notebookPanel.ts). A Pluto
// notebook is a Julia file: its cells, each after a line `# ╔═╡ <id>`, then the order in which Pluto shows them, after
// `# ╔═╡ Cell order:`. Pluto runs its cells by what each uses of the others, whatever the order shown, and writes them in
// the file in an order that runs, each after those it uses: where the two orders differ, each cell of code keeps its
// place in the order in which the panel runs its code (`runOrder`): that shown, each cell after those it needs.

import { localize } from '../../../../../nls.js';
import { closingBracket, foldNotes, plutoFoldMaker, plutoFoldOut, writtenText } from './foldOuts.js';
import { IJupyterCell, IJupyterNotebook } from './notebookPanel.js';

/**
 * A Pluto notebook as Import a Notebook as a Panel reads it: its cells in Pluto's order, the packages of its environment,
 * the labels of its widgets by their variables, and what is left out.
 */
export interface IPlutoNotebook {
	readonly notebook: IJupyterNotebook;
	readonly packages: readonly string[];
	readonly labels: ReadonlyMap<string, string>;
	readonly notes: readonly string[];
}

const CELL = '# ╔═╡ ';
const CELL_ORDER = `${CELL}Cell order:`;
const CELL_METADATA = '# ╠═╡ ';
/** The ends of a cell Pluto keeps out of the notebook run as a file: disabled, or not run as a script. */
const COMMENTED = /^#=╠═╡\s*$|^\s*╠═╡ =#\s*$/;

/** Whether a file is a Pluto notebook: Pluto writes this line first. */
export function isPlutoNotebook(text: string): boolean {
	return text.trimStart().startsWith('### A Pluto.jl notebook ###');
}

/** The code of a cell `begin ... end` without the block, its lines one level less indented. */
function unwrapped(code: string): string {
	const block = /^begin[ \t]*\n(?<body>[\s\S]*)\n[ \t]*end[ \t]*$/.exec(code);
	if (!block?.groups) {
		return code;
	}
	const lines = block.groups.body.split('\n');
	const indents = lines.filter(line => line.trim()).map(line => /^[ \t]*/.exec(line)![0]);
	const shortest = indents.reduce((least, indent) => indent.length < least.length ? indent : least, indents[0] ?? '');
	return lines.map(line => line.startsWith(shortest) ? line.slice(shortest.length) : line.trimStart()).join('\n');
}

/** The text of a Markdown cell, `md"""..."""` or `md"..."`, or undefined for a cell of code. */
function markdownText(code: string): string | undefined {
	return /^md"""(?<text>[\s\S]*)"""$/.exec(code)?.groups?.text ?? /^md"(?<text>(?:[^"\\]|\\.)*)"$/s.exec(code)?.groups?.text;
}

/**
 * The widgets bound inside a Markdown text, `$(@bind x Slider(1:10))`: the text without them, and each as a line of code
 * `@bind x Slider(1:10)`, which the import makes an input. A bold text that starts the widget's line, `**Sample Size**
 * $(@bind ...)`, is the widget's label in Pluto: it goes with the widget, by its variable, as its input's label, and
 * out of the text.
 */
function boundInText(text: string, labels: Map<string, string>): { readonly text: string; readonly binds: string[] } {
	const binds: string[] = [];
	let rest = '';
	let index = 0;
	for (let start = text.indexOf('$(@bind', index); start >= 0; start = text.indexOf('$(@bind', index)) {
		let depth = 0;
		let end = start + 1;
		for (; end < text.length; end++) {
			depth += text[end] === '(' ? 1 : text[end] === ')' ? -1 : 0;
			if (depth === 0) {
				break;
			}
		}
		const before = text.slice(index, start);
		const bind = text.slice(start + 2, end).trim();
		const bold = /(?:^|\n)[ \t]*(?:\*\*(?<stars>[^*\n]+)\*\*|__(?<underscores>[^_\n]+)__)[ \t]*:?[ \t]*$/.exec(before);
		const name = /^@bind\s+(?<name>[A-Za-z_]\w*)/.exec(bind)?.groups?.name;
		const label = (bold?.groups?.stars ?? bold?.groups?.underscores)?.trim().replace(/:$/, '');
		if (bold && name && label) {
			labels.set(name, label);
			rest += before.slice(0, bold.index + (bold[0].startsWith('\n') ? 1 : 0));
		} else {
			rest += before;
		}
		binds.push(bind);
		index = end + 1;
	}
	return { text: rest + text.slice(index), binds };
}

/** The formulas in the lines of Julia's Markdown, ` ``x^2`` `, as a notebook writes them, `$x^2$`; code stays code. */
function dollarFormulas(text: string): string {
	return text.replace(/^[ \t]*(?<fence>`{3,}|~{3,})[^\n]*\n[\s\S]*?^[ \t]*\k<fence>[ \t]*$|(?<!`)``(?!`)(?<formula>[^`]+)``(?!`)|(?<!`)`[^`\n]+`(?!`)/gm, (written, _fence, formula?: string) => formula?.trim() ? `$${formula.trim()}$` : written);
}

/** A Markdown text with each `$(call(...))` that `foldOf` makes a fold-out box of replaced by the Markdown of the box. */
function foldsInText(text: string, foldOf: (code: string) => string | undefined): string {
	let out = '';
	let at = 0;
	for (const shown of text.matchAll(/\$\((?=(?:PlutoUI\.)?[A-Za-z_]\w*!?\()/g)) {
		const end = shown.index >= at ? closingBracket(text, shown.index + 1) : -1;
		const fold = end < 0 ? undefined : foldOf(text.slice(shown.index + 2, end).trim());
		if (fold !== undefined) {
			out += `${text.slice(at, shown.index).trimEnd()}\n\n${fold}\n\n`;
			at = end + 1 + /^[ \t]*/.exec(text.slice(end + 1))![0].length;
		}
	}
	return out + text.slice(at);
}

/** Whether a text of Julia's Markdown shows a value, `$(x)` or `$x`, outside its code and its formulas, `$x^2$`. */
function showsValue(text: string): boolean {
	const plain = text.replace(/```[\s\S]*?```|``[^`]+``|`[^`\n]+`|\\\$|\$\$[\s\S]*?\$\$/g, ' ').replace(/\$(?![\s$])(?:[^$\n]*[^$\s])\$(?![\p{L}(])/gu, ' ');
	return /\$[\p{L}_(]/u.test(plain);
}

/**
 * The paragraphs of a Markdown text one after the other in parts, those that show a value apart from the others: the
 * panel shows the others as its text, and runs these. A paragraph goes with the one before when it is indented, as the
 * rest of a note or of an item, and a block of code or of a formula is not divided.
 */
function valueParts(text: string): { readonly text: string; readonly value: boolean }[] {
	const paragraphs: string[] = [];
	let open = false;
	let apart = true;
	for (const line of text.trim().split('\n')) {
		if (!open && !line.trim()) {
			apart = true;
			continue;
		}
		if (paragraphs.length && (open || !apart && !/^#{1,6}\s/.test(paragraphs[paragraphs.length - 1]) || /^\s/.test(line))) {
			paragraphs[paragraphs.length - 1] += (apart && !open ? '\n\n' : '\n') + line;
		} else {
			paragraphs.push(line);
		}
		apart = false;
		if (/^\s*(?:```|\$\$\s*$)/.test(line)) {
			open = !open;
		}
	}
	const parts: { text: string; value: boolean }[] = [];
	for (const paragraph of paragraphs) {
		const value = showsValue(paragraph);
		const last = parts[parts.length - 1];
		if (last?.value === value) {
			last.text += `\n\n${paragraph}`;
		} else {
			parts.push({ text: paragraph, value });
		}
	}
	return parts;
}

/** A name of Julia: letters of any alphabet, digits, `_` and `!`. */
export const NAME = /[\p{L}_][\p{L}\p{M}\p{N}_!\u2032-\u2034\u2080-\u2089]*/gu;

/** Whether what a cell does may serve any other, by no name of its own: it loads packages or a file, makes code, or adds methods to a function of a module. */
export function servesAny(code: string): boolean {
	return /(?:^|[;\s])(?:using|import)\s|\binclude\(|@eval\b|\beval\(|^\s*function\s+[\w.]+\.[^\s(]+\(|^\s*[\w.]+\.[^\s(=]+\([^=\n]*\)\s*(?:where\b[^=]*)?=(?!=)/m.test(code);
}

/**
 * The names a cell may define: those before an `=`, those of functions, macros and types, and all those of a line that
 * calls a macro, which may define any of them, but for `@bind`, which defines one. More than it defines, as the variables of a `let`: that only runs a cell
 * sooner than it has to.
 */
function namesMade(code: string): Set<string> {
	const names = new Set<string>();
	const add = (text: string) => [...text.matchAll(NAME)].forEach(name => names.add(name[0]));
	for (const line of code.replace(/#=[\s\S]*?=#/g, ' ').split('\n')) {
		const bound = /@bind\s+(?<name>[\p{L}_][\p{L}\p{N}_!]*)/u.exec(line)?.groups?.name;
		if (bound) {
			names.add(bound);
		} else if (/^[^"#]*@\p{L}/u.test(line) || /^\s*(?:function|macro|struct|mutable|abstract|primitive|module|const|global)\b/.test(line)) {
			add(line);
		}
		for (const assigned of line.matchAll(/(?<left>[^=;]*?)(?:[-+*/^|&\u00f7]?=)(?![=>])/g)) {
			add(assigned.groups!.left);
		}
	}
	return names;
}

/** The names a cell surely defines, on lines at its top level: variables, functions, types, macros and bound widgets. */
function namesDefined(code: string): Set<string> {
	const names = new Set<string>();
	for (const line of code.split('\n')) {
		const name = /^(?:const\s+|global\s+)?(?<name>[\p{L}_][\p{L}\p{M}\p{N}_!\u2032-\u2034\u2080-\u2089]*)(?:\([^=]*\))?\s*(?:::[^=]+|where\b[^=]*)?=(?![=>])/u.exec(line)
			?? /^(?:function|macro|struct|mutable struct|abstract type|primitive type|@bind)\s+(?<name>[\p{L}_][\p{L}\p{M}\p{N}_!\u2032-\u2034\u2080-\u2089]*)/u.exec(line);
		if (name?.groups) {
			names.add(name.groups.name);
		}
	}
	return names;
}

/** The names a cell uses in its code, not in its comments, nor in its strings but for what they interpolate (`$x`, `$(...)`), nor as a field (`.x`), a symbol (`:x`) or a keyword (`x =`). */
function namesUsed(code: string): Set<string> {
	const plain = code
		.replace(/"""[\s\S]*?"""|"(?:[^"\\]|\\.)*"|#=[\s\S]*?=#|#.*$/gm, text => text.startsWith('#') ? ' ' : [...text.matchAll(/\$(?:\((?<call>[^\n]*)\)|(?<name>[\p{L}_][\p{L}\p{N}_!]*))/gu)].map(part => part.groups!.call ?? part.groups!.name).join(' '))
		.replace(/[.:][\p{L}_][\p{L}\p{N}_!]*|[\p{L}_][\p{L}\p{N}_!]*\s*=(?![=>])/gu, ' ');
	return new Set([...plain.matchAll(NAME)].map(name => name[0]));
}

/**
 * The cells of code, given in the order shown with their places in the file, in an order that runs: that shown, but for
 * the cells below that a cell needs, which run just before it. A cell needs one that comes before it in the file, whose
 * order runs, and that makes a name it uses or may serve any cell; and, for a file saved in an order that does not run,
 * one that surely defines a name it uses and does not need it in turn. Pluto's file alone would run a cell that needs one shown
 * last after nearly all the others, most of which it has no use for.
 */
function runningOrder(cells: readonly { readonly place: number; readonly code: string }[]): number[] {
	const made = cells.map(cell => namesMade(cell.code));
	const any = cells.map(cell => servesAny(cell.code));
	const used = cells.map(cell => new Set([...cell.code.matchAll(NAME)].map(name => name[0])));
	const defined = cells.map(cell => namesDefined(cell.code));
	const surely = cells.map(cell => namesUsed(cell.code));
	const byFile = cells.map((cell, index) => cells.map((_, other) => other).filter(other => cells[other].place < cell.place && (any[other] || [...made[other]].some(name => used[index].has(name)))));
	// Those each cell needs by the file, and those that they need in turn
	const all = new Map<number, Set<number>>();
	[...cells.keys()].sort((a, b) => cells[a].place - cells[b].place).forEach(index => all.set(index, new Set(byFile[index].flatMap(other => [other, ...all.get(other)!]))));
	const needs = (index: number) => [...byFile[index], ...cells.map((_, other) => other).filter(other =>
		cells[other].place > cells[index].place && !all.get(other)!.has(index) && [...defined[other]].some(name => surely[index].has(name) && !defined[index].has(name)))];
	const running: number[] = [];
	const taken = new Set<number>();
	const take = (index: number) => {
		if (taken.has(index)) {
			return;
		}
		taken.add(index);
		needs(index)
			.sort((a, b) => cells[a].place - cells[b].place)
			.forEach(take);
		running.push(index);
	};
	cells.forEach((_, index) => take(index));
	return running;
}

/** The packages of the notebook's environment, which Pluto writes in the notebook as PLUTO_PROJECT_TOML_CONTENTS. */
function projectPackages(code: string): string[] {
	const deps = /\[deps\](?<deps>[\s\S]*?)(?:\n\[|""")/.exec(code)?.groups?.deps ?? '';
	return [...deps.matchAll(/^\s*(?<name>[A-Za-z]\w*)\s*=/gm)].map(match => match.groups!.name);
}

/**
 * The cells of a Pluto notebook in the order Pluto shows them, a Markdown cell for each text and a code cell for each
 * code, with its place in the order in which they run when that is another; the packages of its environment; and what is left out.
 */
export function plutoNotebook(text: string): IPlutoNotebook {
	const notes: string[] = [];
	const content = text.replace(/\r\n/g, '\n');
	const orderAt = content.indexOf(CELL_ORDER);
	const body = orderAt >= 0 ? content.slice(0, orderAt) : content;
	// Each cell by its id: its code, and whether it is disabled
	const cells = new Map<string, { code: string; disabled: boolean }>();
	for (const part of body.split(CELL).slice(1)) {
		const newline = part.indexOf('\n');
		const id = part.slice(0, newline).trim();
		const lines = part.slice(newline + 1).split('\n');
		const metadata = lines.filter(line => line.startsWith(CELL_METADATA));
		const code = lines.filter(line => !line.startsWith(CELL_METADATA) && !COMMENTED.test(line)).join('\n').trim();
		cells.set(id, { code, disabled: metadata.some(line => /disabled\s*=\s*true/.test(line)) });
	}
	const order = orderAt >= 0
		? [...content.slice(orderAt).matchAll(/^# \S{2}(?<id>[0-9a-f-]{36})\s*$/gm)].map(match => match.groups!.id)
		: [...cells.keys()];

	const packages: string[] = [];
	const labels = new Map<string, string>();
	const jupyterCells: IJupyterCell[] = [];
	// Each cell of code: its index in `jupyterCells`, and its place in the file, whose order runs
	const inFile = new Map([...cells.keys()].map((id, place) => [id, place]));
	const codes: { readonly index: number; readonly place: number }[] = [];
	let disabled = 0;
	let tableOfContents = false;
	// The functions of the notebook that make a fold-out box, `hint(text) = details("Hint", text)`, by name
	const makers = new Map([...cells.values()].flatMap(cell => unwrapped(cell.code).split('\n')).flatMap(line => plutoFoldMaker(line) ?? []).map(maker => [maker.name, maker.call]));
	let foldsWithCode = 0;
	let foldsLeft = false;
	/** The fold-out box that is all of `code`: a call of PlutoUI's `details`, or of a function of the notebook that calls it. */
	const foldOutOf = (code: string) => {
		const call = /^(?<name>[A-Za-z_]\w*!?)\((?<contents>[\s\S]*)\)\s*;?$/.exec(code);
		const maker = call?.groups && makers.get(call.groups.name);
		const fold = plutoFoldOut(maker ? maker(call!.groups!.contents) : code);
		foldsWithCode += fold?.codes.length ? 1 : 0;
		return fold;
	};
	/** Adds a cell, or a part of one, whose code is `source`, as the texts and codes of the cell `id`. */
	const addCell = (source: string, id: string) => {
		const addCode = (code: string) => codes.push({ index: jupyterCells.push({ cell_type: 'code', source: code }) - 1, place: inFile.get(id)! });
		const markdown = markdownText(source);
		if (markdown !== undefined) {
			// The boxes shown among the text, `$(details("Hint", "..."))`, are part of it
			const inside: string[] = [];
			const folded = foldsInText(markdown, code => {
				const fold = foldOutOf(code);
				inside.push(...fold?.codes ?? []);
				return fold?.markdown;
			});
			const { text: rest, binds } = boundInText(folded, labels);
			// The widgets before the first text that shows a value, which may be theirs
			let bound = binds.join('\n');
			for (const part of showsValue(rest) ? valueParts(rest) : [{ text: rest, value: false }]) {
				if (part.value) {
					addCode(`${bound ? `${bound}\n` : ''}using Markdown\nmd"""\n${part.text.replace(/\\"/g, '"')}\n"""`);
					bound = '';
				} else {
					jupyterCells.push({ cell_type: 'markdown', source: dollarFormulas(part.text) });
				}
			}
			if (bound) {
				addCode(bound);
			}
			inside.forEach(code => addCell(code, id));
			return;
		}
		// A box written in HTML, `html"<details>...</details>"`, is text
		const html = /^html"[\s\S]*<details\b/i.test(source) ? writtenText(source) : undefined;
		if (html) {
			jupyterCells.push({ cell_type: 'markdown', source: html });
			return;
		}
		// PlutoUI's table of contents is drawn by Pluto: the panel has its own steps
		const code = unwrapped(source).split('\n').filter(line => {
			const contents = /^\s*TableOfContents\(.*\)\s*;?\s*$/.test(line);
			tableOfContents ||= contents;
			return !contents && !plutoFoldMaker(line);
		}).join('\n').trim();
		const fold = foldOutOf(code);
		if (fold) {
			if (fold.markdown) {
				jupyterCells.push({ cell_type: 'markdown', source: dollarFormulas(fold.markdown) });
			}
			fold.codes.forEach(part => addCell(part, id));
		} else if (code) {
			foldsLeft ||= /(?<![\w.!])(?:PlutoUI\.)?details\(/.test(code) && !/(?:^|\n)\s*(?:function\s+)?details\([^\n]*\)\s*=(?!=)|\bfunction\s+details\(/.test(code);
			addCode(code);
		}
	};
	for (const id of order) {
		const cell = cells.get(id);
		if (!cell || !cell.code) {
			continue;
		}
		if (/^PLUTO_(?:PROJECT|MANIFEST)_TOML_CONTENTS\s*=/.test(cell.code)) {
			if (cell.code.startsWith('PLUTO_PROJECT')) {
				packages.push(...projectPackages(cell.code));
			}
			continue;
		}
		if (cell.disabled) {
			disabled++;
			continue;
		}
		addCell(cell.code, id);
	}

	// The place of each cell in the order in which they run, when that is not the order shown
	const running = runningOrder(codes.map(code => ({ place: code.place, code: String(jupyterCells[code.index].source) })));
	if (running.some((shown, index) => shown !== index)) {
		running.forEach((shown, index) => {
			const cell = codes[shown].index;
			jupyterCells[cell] = { ...jupyterCells[cell], runOrder: index + 1 };
		});
	}
	if (disabled) {
		notes.push(disabled === 1
			? localize('plutoNotebook.disabled', "A disabled cell is left out.")
			: localize('plutoNotebook.disabledCells', "{0} disabled cells are left out.", disabled));
	}
	if (tableOfContents) {
		notes.push(localize('plutoNotebook.tableOfContents', "PlutoUI's table of contents is left out: the panel's steps take its place."));
	}
	notes.push(...foldNotes(foldsWithCode));
	if (foldsLeft) {
		notes.push(localize('plutoNotebook.foldsLeft', "A fold-out box that code makes (`details`) is left as code, which needs PlutoUI: write it in the text, between <details> and </details>."));
	}
	return { notebook: { cells: jupyterCells, metadata: { language_info: { name: 'julia' } } }, packages, labels, notes };
}
