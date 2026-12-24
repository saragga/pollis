/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../../nls.js';
import { isPanelLanguage, languageId } from './codeLanguages.js';
import { foldNotes, foldTitle } from './foldOuts.js';
import { IJupyterCell, IJupyterNotebook } from './notebookPanel.js';
import { quartoTheorem } from './theorems.js';

/** A Quarto or R Markdown document as Import a Notebook as a Panel reads it: its cells, in the language of its code, and what is left out. */
export interface IQuartoNotebook {
	readonly notebook: IJupyterNotebook;
	readonly notes: readonly string[];
}

/** The code blocks Quarto draws, not runs: diagrams and Observable JS, which stay in the text. */
const DRAWN = ['mermaid', 'dot', 'ojs'];

/** The value of a key at the top level of the YAML front matter, unquoted, when it is on one line. */
function yamlValue(yaml: string, key: string): string | undefined {
	const value = new RegExp(`^${key}:[ \\t]*(?<value>\\S.*)$`, 'm').exec(yaml)?.groups?.value.trim();
	return value?.replace(/^"(?<text>.*)"$|^'(?<single>.*)'$/, (_match, text?: string, single?: string) => text ?? single ?? '');
}

/** The cell options of a code block, its first lines `#| key: value` (`--|` in SQL, `//|` in Rust, C++ and JavaScript), and the code after them. */
function cellOptions(lines: readonly string[]): { readonly options: Map<string, string>; readonly code: string[] } {
	const options = new Map<string, string>();
	let index = 0;
	for (; index < lines.length; index++) {
		const option = /^(?:#|--|\/\/)\|\s*(?<key>[\w-]+)\s*:\s*(?<value>.*)$/.exec(lines[index]);
		if (!option?.groups) {
			break;
		}
		options.set(option.groups.key, option.groups.value.trim());
	}
	return { options, code: lines.slice(index) };
}

/**
 * The lines of a cell tagged `parameters`, `name = value`, as Colab's form fields, which the import makes inputs: a
 * number, an integer, true or false, or a string. Other lines stay as they are.
 */
function parameterLines(code: readonly string[]): string[] {
	return code.map(line => {
		const parameter = /^(?<name>[A-Za-z_]\w*)\s*=\s*(?<value>"(?:[^"\\]|\\.)*"|true|false|[-+]?\d+(?:\.\d*)?(?:[eE][-+]?\d+)?)\s*(?:#.*)?$/.exec(line);
		if (!parameter?.groups) {
			return line;
		}
		const { name, value } = parameter.groups;
		const type = value.startsWith('"') ? 'string' : value === 'true' || value === 'false' ? 'boolean' : /^[-+]?\d+$/.test(value) ? 'integer' : 'number';
		return `${name} = ${value} #@param {type:"${type}"}`;
	});
}

/**
 * A Quarto document (`.qmd`), or an R Markdown one (`.Rmd`), as a notebook. The title of its YAML front matter is the
 * first heading, and its description or abstract the text under it. A code block `{julia}` is a code cell, its options `#| ...` read and left
 * out: with `eval: false` the block stays in the text as code to read, and a cell tagged `parameters` gives the
 * panel's inputs. A block in another language Pollis makes panels of, `{r}` or `{python}`, is a code cell in that
 * language, its code as it is written; blocks of any other language stay in the text. Callouts are quotes, with their
 * title in bold, and those that collapse (`collapse="true"`) fold-out boxes; theorems, proofs and the like (`::: {#thm-x}`) are LaTeX's environments; other divs (`:::`), shortcodes (`{{< ... >}}`) and the attributes of headings (`{#sec-x}`) are left out,
 * and inline code `` `{julia} x` `` is `` `x` ``.
 */
export function quartoNotebook(text: string): IQuartoNotebook {
	const notes: string[] = [];
	let body = text.replace(/\r\n?/g, '\n');
	let yaml = '';
	const front = /^---\n(?<yaml>[\s\S]*?)\n(?:---|\.\.\.)[ \t]*(?:\n|$)/.exec(body);
	if (front?.groups) {
		yaml = front.groups.yaml;
		body = body.slice(front[0].length);
	}

	const cells: IJupyterCell[] = [];
	let markdown: string[] = [];
	const flush = () => {
		const source = markdown.join('\n').replace(/^\n+|\n+$/g, '');
		if (source) {
			cells.push({ cell_type: 'markdown', source });
		}
		markdown = [];
	};
	const title = yamlValue(yaml, 'title');
	const intro = yamlValue(yaml, 'description') ?? yamlValue(yaml, 'abstract');
	if (title) {
		markdown.push(`# ${title}`, '');
	}
	if (intro && intro !== '|' && intro !== '>') {
		markdown.push(intro, '');
	}

	// The language of each block run, to say which language the document is in
	const languages: string[] = [];
	// In R Markdown, `r x` is inline code; elsewhere it is a name in backticks
	const inline = /^`{3,}\s*\{r\b/im.test(body) ? /`(?:\{(?:julia|r|python)\}\s*|r )([^`]*)`/g : /`\{(?:julia|r|python)\}\s*([^`]*)`/g;
	let otherBlocks = 0;
	// The code in a fold-out box, shown under it, and the boxes with some
	const held: IJupyterCell[] = [];
	let foldsWithCode = 0;
	/** Adds a cell of code after the text before it. */
	const addCode = (cell: IJupyterCell) => {
		// Code ends the theorem it is in: a theorem is in one text
		for (const { theorem } of [...divs].reverse()) {
			if (theorem && !theorem.closed) {
				markdown.push(`\\end{${theorem.environment}}`, '');
				theorem.closed = true;
			}
		}
		flush();
		cells.push(cell);
	};
	/** Writes the title of the callout being read, `heading` when one opens it, before its first line. */
	const startCallout = (heading?: string) => {
		const callout = [...divs].reverse().find(open => open.callout);
		if (!callout || callout.titled) {
			return;
		}
		callout.titled = true;
		callout.title = heading ?? callout.title;
		if (callout.fold) {
			const quote = divs.some(div => div.callout && !div.fold) ? '> ' : '';
			markdown.push(...['', `<details${callout.fold === 'open' ? ' open' : ''}>`, `<summary>${foldTitle(callout.title)}</summary>`, ''].map(line => `${quote}${line}`.trimEnd()));
		} else {
			markdown.push(`> **${callout.title}**`, '>');
		}
	};
	/** The end of the div last opened: its theorem or fold-out box ended, and the code of the box after it. */
	const endDiv = () => {
		const div = divs.pop();
		if (div?.theorem && !div.theorem.closed) {
			markdown.push(`\\end{${div.theorem.environment}}`, '');
		}
		if (div?.fold) {
			const quote = divs.some(open => open.callout && !open.fold) ? '> ' : '';
			// A box with no text is its title, in bold, over its code
			markdown.push(...(div.titled ? ['', '</details>', ''] : held.length ? ['', `**${div.title}**`, ''] : []).map(line => `${quote}${line}`.trimEnd()));
			if (held.length && !divs.some(open => open.fold)) {
				foldsWithCode++;
				held.splice(0).forEach(addCode);
			}
		}
	};
	// The divs open: a callout (its lines quoted, its title not yet written; `fold` for one that collapses, whose lines are those of a fold-out box, closed or open) or another div (its fences left out)
	const divs: { callout: boolean; titled: boolean; title: string; fold?: 'closed' | 'open'; theorem?: { readonly environment: string; readonly label: string; readonly line: number; closed: boolean; begun: boolean } }[] = [];
	const lines = body.split('\n');
	for (let index = 0; index < lines.length; index++) {
		const line = lines[index];
		const quote = divs.some(div => div.callout && !div.fold) ? '> ' : '';
		// A fenced block: run when its language is in braces, `{julia}`, else text
		const fence = /^(?<ticks>`{3,})\s*(?<info>.*)$/.exec(line);
		if (fence?.groups) {
			const end = lines.findIndex((other, at) => at > index && new RegExp(`^\`{${fence.groups!.ticks.length},}\\s*$`).test(other));
			const blockLines = lines.slice(index + 1, end < 0 ? lines.length : end);
			index = end < 0 ? lines.length : end;
			const run = /^\{(?<language>[A-Za-z][\w-]*)(?<rest>[^}]*)\}\s*$/.exec(fence.groups.info);
			const language = languageId(run?.groups?.language);
			if (!language || DRAWN.includes(language)) {
				startCallout();
				markdown.push(...[fence.groups.ticks + (language ?? fence.groups.info), ...blockLines, fence.groups.ticks].map(text => quote + text));
				continue;
			}
			languages.push(language);
			const { options, code } = cellOptions(blockLines);
			const evaluated = !/^(?:false|FALSE)$/.test(options.get('eval') ?? '') && !/eval\s*=\s*(?:false|FALSE)/.test(run?.groups?.rest ?? '');
			if (!isPanelLanguage(language) || !evaluated) {
				otherBlocks += isPanelLanguage(language) ? 0 : 1;
				startCallout();
				markdown.push(...[fence.groups.ticks + language, ...code, fence.groups.ticks].map(text => quote + text));
				continue;
			}
			const parameters = language === 'julia' && /\bparameters\b/.test(options.get('tags') ?? '');
			const cell: IJupyterCell = { cell_type: 'code', source: (parameters ? parameterLines(code) : code).join('\n'), metadata: { vscode: { languageId: language } } };
			if (divs.some(open => open.fold)) {
				held.push(cell);
			} else {
				addCode(cell);
			}
			continue;
		}
		// A div: a callout opens a quote, `::: {.callout-note title="..."}`; another div's fences are left out
		const div = /^:{3,}\s*(?<attributes>.*)$/.exec(line);
		if (div?.groups) {
			if (!div.groups.attributes) {
				endDiv();
				continue;
			}
			const theorem = quartoTheorem(div.groups.attributes);
			if (theorem) {
				const label = theorem.label ? `\\label{${theorem.label}}` : '';
				markdown.push('', `\\begin{${theorem.environment}}${theorem.name ? `[${theorem.name}]` : ''}${label}`);
				divs.push({ callout: false, titled: true, title: '', theorem: { environment: theorem.environment, label, line: markdown.length - 1, closed: false, begun: !!theorem.name } });
				continue;
			}
			const callout = /\.callout-(?<type>\w+)/.exec(div.groups.attributes)?.groups?.type;
			const calloutTitle = /title\s*=\s*"(?<title>[^"]*)"/.exec(div.groups.attributes)?.groups?.title;
			const collapse = callout ? /collapse\s*=\s*"?(?<collapse>true|false)/.exec(div.groups.attributes)?.groups?.collapse : undefined;
			divs.push({ callout: !!callout, titled: false, ...(collapse ? { fold: collapse === 'true' ? 'closed' as const : 'open' as const } : {}), title: calloutTitle ?? (callout ? callout.charAt(0).toUpperCase() + callout.slice(1) : '') });
			continue;
		}
		let textLine = line.replace(/\{\{<[^>]*>\}\}/g, '').replace(inline, '`$1`');
		const heading = /^(?<marks>#{1,6})\s+(?<text>.*?)(?:\s+\{[^}]*\})?\s*$/.exec(textLine);
		const callout = [...divs].reverse().find(open => open.callout);
		// A heading that opens a theorem is its name
		const theorem = divs[divs.length - 1]?.theorem;
		if (theorem && !theorem.begun && textLine.trim()) {
			theorem.begun = true;
			if (heading?.groups) {
				markdown[theorem.line] = `\\begin{${theorem.environment}}[${heading.groups.text}]${theorem.label}`;
				continue;
			}
		}
		if (callout && !callout.titled) {
			if (!textLine.trim()) {
				continue;
			}
			// A heading that opens a callout is its title
			startCallout(heading?.groups?.text);
			if (heading?.groups) {
				continue;
			}
		} else if (heading?.groups) {
			textLine = `${heading.groups.marks} ${heading.groups.text}`;
		}
		if (!textLine.trim() && line.trim()) {
			continue;
		}
		markdown.push(quote ? `${quote}${textLine}`.trimEnd() : textLine);
	}
	// A box the document never closes ends with it
	while (divs.some(open => open.fold)) {
		endDiv();
	}
	flush();
	notes.push(...foldNotes(foldsWithCode));

	if (otherBlocks) {
		notes.push(otherBlocks === 1
			? localize('quartoNotebook.otherBlock', "1 block of code in a language Pollis makes no panels of stays in the text.")
			: localize('quartoNotebook.otherBlocks', "{0} blocks of code in languages Pollis makes no panels of stay in the text.", otherBlocks));
	}
	// The language of the document: Julia when any block runs Julia; else that of its blocks, its engine or its kernel
	const jupyter = yamlValue(yaml, 'jupyter') ?? /^\s+language:\s*(?<language>\S+)/m.exec(yaml)?.groups?.language;
	const engine = yamlValue(yaml, 'engine');
	const language = languages.includes('julia') ? 'julia'
		: languages[0] ?? (engine === 'julia' ? 'julia' : engine === 'knitr' ? 'r' : jupyter) ?? 'julia';
	return { notebook: { cells, metadata: { language_info: { name: language } } }, notes };
}
