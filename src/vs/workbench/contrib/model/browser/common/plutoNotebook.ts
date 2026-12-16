/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// A Pluto notebook read as the cells of a Jupyter notebook, for Import a Notebook as a Panel (notebookPanel.ts). A Pluto
// notebook is a Julia file: its cells, each after a line `# ╔═╡ <id>`, then the order in which Pluto shows them, after
// `# ╔═╡ Cell order:`. Pluto runs its cells by what each uses of the others, whatever their order; a panel runs its steps
// in order, so a cell that uses what a cell below it defines is named.

import { localize } from '../../../../../nls.js';
import { IJupyterCell, IJupyterNotebook } from './notebookPanel.js';

/**
 * A Pluto notebook as Import a Notebook as a Panel reads it: its cells in Pluto's order, the packages of its environment,
 * the labels of its widgets by their variables, and what is left out or out of order.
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

/** The names a cell defines at its top level: variables assigned, functions, types, macros and bound widgets. */
function definedNames(code: string): Set<string> {
	const names = new Set<string>();
	for (const line of code.split('\n')) {
		const assigned = /^(?:const\s+|global\s+)?\(?(?<names>[A-Za-z_]\w*(?:\s*,\s*[A-Za-z_]\w*)*)\)?\s*(?:::[^=]+)?=(?![=>])/.exec(line);
		const defined = /^(?:function|macro|struct|mutable struct|abstract type|primitive type)\s+(?<name>[A-Za-z_]\w*)/.exec(line)
			?? /^(?<name>[A-Za-z_]\w*)\s*\([^)]*\)\s*(?:where\s.*)?=(?![=>])/.exec(line)
			?? /^@bind\s+(?<name>[A-Za-z_]\w*)/.exec(line);
		if (defined?.groups) {
			names.add(defined.groups.name);
		} else if (assigned?.groups) {
			assigned.groups.names.split(',').forEach(name => names.add(name.trim()));
		}
	}
	return names;
}

/** The names a cell uses: words outside its strings and comments, not a field (`.x`), a symbol (`:x`) or a keyword argument (`x =`). */
function usedNames(code: string): Set<string> {
	const plain = code.replace(/"""[\s\S]*?"""|"(?:[^"\\]|\\.)*"|#=[\s\S]*?=#|#.*$/gm, ' ');
	return new Set([...plain.matchAll(/(?<![.\w:@])(?<name>[A-Za-z_]\w*)(?!\s*=[^=>])/g)].map(match => match.groups!.name));
}

/** The packages of the notebook's environment, which Pluto writes in the notebook as PLUTO_PROJECT_TOML_CONTENTS. */
function projectPackages(code: string): string[] {
	const deps = /\[deps\](?<deps>[\s\S]*?)(?:\n\[|""")/.exec(code)?.groups?.deps ?? '';
	return [...deps.matchAll(/^\s*(?<name>[A-Za-z]\w*)\s*=/gm)].map(match => match.groups!.name);
}

/**
 * The cells of a Pluto notebook in the order Pluto shows them, a Markdown cell for each text and a code cell for each
 * code; the packages of its environment; and what is left out or out of order.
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
	// The names each code cell defines and uses, in order, to find those used above the cell that defines them
	const codes: { readonly defines: Set<string>; readonly uses: Set<string> }[] = [];
	let disabled = 0;
	let tableOfContents = false;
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
		const markdown = markdownText(cell.code);
		if (markdown !== undefined) {
			const { text: rest, binds } = boundInText(markdown, labels);
			jupyterCells.push({ cell_type: 'markdown', source: rest });
			if (binds.length) {
				jupyterCells.push({ cell_type: 'code', source: binds.join('\n') });
				codes.push({ defines: definedNames(binds.join('\n')), uses: new Set() });
			}
			continue;
		}
		// PlutoUI's table of contents is drawn by Pluto: the panel has its own steps
		const code = unwrapped(cell.code).split('\n').filter(line => {
			const contents = /^\s*TableOfContents\(.*\)\s*;?\s*$/.test(line);
			tableOfContents ||= contents;
			return !contents;
		}).join('\n').trim();
		if (code) {
			jupyterCells.push({ cell_type: 'code', source: code });
			codes.push({ defines: definedNames(code), uses: usedNames(code) });
		}
	}

	// The names a cell uses that only a cell below it defines: in the panel, its step would run before they exist
	const early = new Set<string>();
	codes.forEach((cell, index) => {
		const above = new Set(codes.slice(0, index + 1).flatMap(other => [...other.defines]));
		for (const name of cell.uses) {
			if (!above.has(name) && codes.slice(index + 1).some(other => other.defines.has(name))) {
				early.add(name);
			}
		}
	});
	if (early.size) {
		const names = [...early].map(name => `\`${name}\``);
		notes.push(names.length === 1
			? localize('plutoNotebook.order', "Pluto runs cells by what they use, the panel its steps in order: {0} is used above the cell that defines it. Move that cell up, in Pluto or in the panel's TOML.", names[0])
			: localize('plutoNotebook.orders', "Pluto runs cells by what they use, the panel its steps in order: {0} and {1} are used above the cells that define them. Move those cells up, in Pluto or in the panel's TOML.", names.slice(0, -1).join(', '), names[names.length - 1]));
	}
	if (disabled) {
		notes.push(disabled === 1
			? localize('plutoNotebook.disabled', "A disabled cell is left out.")
			: localize('plutoNotebook.disabledCells', "{0} disabled cells are left out.", disabled));
	}
	if (tableOfContents) {
		notes.push(localize('plutoNotebook.tableOfContents', "PlutoUI's table of contents is left out: the panel's steps take its place."));
	}
	return { notebook: { cells: jupyterCells, metadata: { language_info: { name: 'julia' } } }, packages, labels, notes };
}
