/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../../nls.js';
import { IJupyterCell, IJupyterNotebook } from './notebookPanel.js';

/** A Quarto document as Import a Notebook as a Panel reads it: its cells, in the language of its code, and what is left out. */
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

/** The cell options of a code block, its first lines `#| key: value`, and the code after them. */
function cellOptions(lines: readonly string[]): { readonly options: Map<string, string>; readonly code: string[] } {
	const options = new Map<string, string>();
	let index = 0;
	for (; index < lines.length; index++) {
		const option = /^#\|\s*(?<key>[\w-]+)\s*:\s*(?<value>.*)$/.exec(lines[index]);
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
 * A Quarto document (`.qmd`) as a notebook. The title of its YAML front matter is the first heading, and its
 * description or abstract the text under it. A code block `{julia}` is a code cell, its options `#| ...` read and left
 * out: with `eval: false` the block stays in the text as code to read, and a cell tagged `parameters` gives the
 * panel's inputs. Blocks of another language stay in the text, and those of a document whose code is all in another
 * language make it a notebook of that language. Callouts are quotes, with their title in bold; other divs (`:::`),
 * shortcodes (`{{< ... >}}`) and the attributes of headings (`{#sec-x}`) are left out, and inline code `` `{julia} x` ``
 * is `` `x` ``.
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
	let otherBlocks = 0;
	// The divs open: a callout (its lines quoted, its title not yet written) or another div (its fences left out)
	const divs: { callout: boolean; titled: boolean; title: string }[] = [];
	const lines = body.split('\n');
	for (let index = 0; index < lines.length; index++) {
		const line = lines[index];
		const quote = divs.some(div => div.callout) ? '> ' : '';
		// A fenced block: run when its language is in braces, `{julia}`, else text
		const fence = /^(?<ticks>`{3,})\s*(?<info>.*)$/.exec(line);
		if (fence?.groups) {
			const end = lines.findIndex((other, at) => at > index && new RegExp(`^\`{${fence.groups!.ticks.length},}\\s*$`).test(other));
			const blockLines = lines.slice(index + 1, end < 0 ? lines.length : end);
			index = end < 0 ? lines.length : end;
			const run = /^\{(?<language>[A-Za-z][\w-]*)(?<rest>[^}]*)\}\s*$/.exec(fence.groups.info);
			const language = run?.groups?.language.toLowerCase();
			if (!language || DRAWN.includes(language)) {
				markdown.push(...[fence.groups.ticks + (language ?? fence.groups.info), ...blockLines, fence.groups.ticks].map(text => quote + text));
				continue;
			}
			languages.push(language);
			const { options, code } = cellOptions(blockLines);
			const evaluated = !/^(?:false|FALSE)$/.test(options.get('eval') ?? '') && !/eval\s*=\s*(?:false|FALSE)/.test(run?.groups?.rest ?? '');
			if (language !== 'julia' || !evaluated) {
				otherBlocks += language !== 'julia' ? 1 : 0;
				markdown.push(...[fence.groups.ticks + language, ...code, fence.groups.ticks].map(text => quote + text));
				continue;
			}
			flush();
			const parameters = /\bparameters\b/.test(options.get('tags') ?? '');
			cells.push({ cell_type: 'code', source: (parameters ? parameterLines(code) : code).join('\n') });
			continue;
		}
		// A div: a callout opens a quote, `::: {.callout-note title="..."}`; another div's fences are left out
		const div = /^:{3,}\s*(?<attributes>.*)$/.exec(line);
		if (div?.groups) {
			if (!div.groups.attributes) {
				divs.pop();
				continue;
			}
			const callout = /\.callout-(?<type>\w+)/.exec(div.groups.attributes)?.groups?.type;
			const calloutTitle = /title\s*=\s*"(?<title>[^"]*)"/.exec(div.groups.attributes)?.groups?.title;
			divs.push({ callout: !!callout, titled: false, title: calloutTitle ?? (callout ? callout.charAt(0).toUpperCase() + callout.slice(1) : '') });
			continue;
		}
		let textLine = line.replace(/\{\{<[^>]*>\}\}/g, '').replace(/`\{julia\}\s*([^`]*)`/g, '`$1`');
		const heading = /^(?<marks>#{1,6})\s+(?<text>.*?)(?:\s+\{[^}]*\})?\s*$/.exec(textLine);
		const callout = [...divs].reverse().find(open => open.callout);
		if (callout && !callout.titled) {
			if (!textLine.trim()) {
				continue;
			}
			// A heading that opens a callout is its title
			callout.titled = true;
			markdown.push(`> **${heading?.groups ? heading.groups.text : callout.title}**`, '>');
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
	flush();

	if (otherBlocks) {
		notes.push(otherBlocks === 1
			? localize('quartoNotebook.otherBlock', "1 block of code in another language than Julia stays in the text.")
			: localize('quartoNotebook.otherBlocks', "{0} blocks of code in other languages than Julia stay in the text.", otherBlocks));
	}
	// The language of the document: Julia when any block runs Julia; else that of its blocks, its engine or its kernel
	const jupyter = yamlValue(yaml, 'jupyter') ?? /^\s+language:\s*(?<language>\S+)/m.exec(yaml)?.groups?.language;
	const engine = yamlValue(yaml, 'engine');
	const language = languages.includes('julia') ? 'julia'
		: languages[0] ?? (engine === 'julia' ? 'julia' : engine === 'knitr' ? 'r' : jupyter) ?? 'julia';
	return { notebook: { cells, metadata: { language_info: { name: language } } }, notes };
}
