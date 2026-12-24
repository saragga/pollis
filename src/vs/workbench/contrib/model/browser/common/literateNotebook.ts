/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { foldOut } from './foldOuts.js';
import { IJupyterCell, IJupyterNotebook } from './notebookPanel.js';

/**
 * A Julia script written for Literate.jl, read as Literate.notebook reads it: the lines that start with `# ` (or are
 * `#` alone) are Markdown, the other lines code, a new cell starting where one turns into the other or at a line `#-`.
 * A line `#+` starts a code cell that continues the one before, the Markdown between going into it as comments.
 * A block `#= ... =#` is Markdown; `## ` in code is a comment `# `. Lines marked `#md`, `#!nb`, `#jl` or `#src` are
 * left out, and the marks `#nb`, `#!md` and `#!jl` taken off. Documenter's links `[text](@ref)` become their text,
 * its admonitions quotes, and its math the notebook's. `@__NAME__` is the file's name without `.jl`. A cell's metadata,
 * a first line `%% ...`, is left out.
 */
export function literateNotebook(text: string, name: string): IJupyterNotebook {
	let content = text.replace(/\r\n?/g, '\n');
	// Multiline comments, `#=` and `=#` each on a line of its own, are Markdown
	content = content.replace(/^#=+\n(?<body>[\s\S]*?)\n=+#$/gm, (_match, body: string) => body.split('\n').map(line => `# ${line}`).join('\n'));
	const replacements: [RegExp, string][] = [
		[/^#src.*\n?/gm, ''],
		[/.*#src$\n?/gm, ''],
		[/^#(?:!md|nb|!jl) /gm, ''],
		[/ #(?:!md|nb|!jl)$/gm, ''],
		[/^#(?:md|!nb|jl).*\n?/gm, ''],
		[/.*#(?:md|!nb|jl)$\n?/gm, ''],
		[/```math([\s\S]*?)```/g, '$$$$$1$$$$'],
		[/(?<!`)``([^`]+?)``(?!`)/g, '$$$1$$'],
		[/```@raw\s+html([\s\S]*?)```/g, '$1'],
		[/@__NAME__/g, name.replace(/\.jl$/i, '')],
		[/\[([^\]]+?)\]\(@(?:ref|extref|id)(?: [^)]*)?\)/g, '$1'],
	];
	for (const [pattern, replacement] of replacements) {
		content = content.replace(pattern, replacement);
	}
	// Documenter's admonitions, `# !!! note "Title"` and the lines indented under it, as quotes, `details` as a fold-out box
	content = content.replace(/^# !!! \w+(?: ".+")?(?:\n#(?:     .*|[ \t]*(?=\n#     )))+/gm, admonition => {
		const head = /^# !!! (?<type>\w+)(?: "(?<title>.+)")?/.exec(admonition)?.groups;
		const heading = head?.title ?? `${head?.type.charAt(0).toUpperCase() ?? ''}${head?.type.slice(1) ?? ''}`;
		if (head?.type === 'details') {
			return foldOut(heading, admonition.slice(admonition.indexOf('\n') + 1).replace(/^# {5}|^#[ \t]*$/gm, '')).split('\n').map(line => `# ${line}`.trimEnd()).join('\n');
		}
		return `# > **${heading}**\n# >${admonition.slice(admonition.indexOf('\n')).replace(/\n#     /g, '\n# > ').replace(/\n#[ \t]*(?=\n)/g, '\n# >')}`;
	});

	// The chunks of Markdown and code, as Literate's parser makes them
	type Chunk = { markdown: boolean; lines: string[]; continued: boolean };
	const isMarkdown = (line: string) => /^\s*#( .*)?$/.test(line) && !/^\s*##/.test(line);
	const lines = content.split('\n').map(line => line.trimEnd());
	const chunks: Chunk[] = [{ markdown: isMarkdown(lines[0] ?? ''), lines: [], continued: false }];
	for (const line of lines) {
		const last = chunks[chunks.length - 1];
		if (/^\s*#-/.test(line)) {
			chunks.push({ markdown: last.markdown, lines: [], continued: false });
		} else if (/^\s*#\+/.test(line)) {
			const code = [...chunks].reverse().find(chunk => !chunk.markdown);
			if (code) {
				code.continued = true;
			}
			chunks.push({ markdown: false, lines: [], continued: false });
		} else if (isMarkdown(line)) {
			if (!last.markdown) {
				chunks.push({ markdown: true, lines: [], continued: false });
			}
			chunks[chunks.length - 1].lines.push(/^\s*#(?: (?<text>.*))?$/.exec(line)?.groups?.text ?? '');
		} else {
			if (last.markdown) {
				chunks.push({ markdown: false, lines: [], continued: false });
			}
			chunks[chunks.length - 1].lines.push(line.replace(/^(\s*)#(# .*)$/, '$1$2').replace(/^(\s*#)#$/, '$1'));
		}
	}

	// Empty chunks out, and the empty lines at the start and end of each; then a chunk's first line `%% ...`, the
	// metadata of its cell in a notebook (a slide, say), which a panel has no use for
	const kept = chunks.filter(chunk => chunk.lines.some(line => line.trim()));
	for (const chunk of kept) {
		while (!chunk.lines[0].trim()) {
			chunk.lines.shift();
		}
		while (!chunk.lines[chunk.lines.length - 1].trim()) {
			chunk.lines.pop();
		}
		if (chunk.lines[0].startsWith('%% ')) {
			chunk.lines.shift();
		}
	}

	// A notebook's cells do not continue: the chunks after a `#+` go into the code cell before them
	const cells: IJupyterCell[] = [];
	let continued = false;
	for (const chunk of kept.filter(chunk => chunk.lines.length)) {
		const previous = cells[cells.length - 1];
		if (continued && previous) {
			const added = chunk.markdown ? chunk.lines.map(line => `# ${line}`.trimEnd()) : chunk.lines;
			cells[cells.length - 1] = { cell_type: 'code', source: `${previous.source}\n${added.join('\n')}` };
		} else {
			cells.push({ cell_type: chunk.markdown ? 'markdown' : 'code', source: chunk.lines.join('\n') });
		}
		if (!chunk.markdown) {
			continued = chunk.continued;
		}
	}
	return { cells, metadata: { language_info: { name: 'julia' } } };
}
