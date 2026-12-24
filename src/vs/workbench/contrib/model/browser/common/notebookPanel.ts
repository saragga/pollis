/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Import a Notebook as a Panel: a Jupyter notebook (.ipynb, as Jupyter, Google Colab and VS Code save it) made into the
// TOML of a Time Arrow panel. Its headings give the panel's title, parts, steps and sub-steps; the Markdown under a
// heading is the text of its step, and the code cells under it its code. A widget bound with Pluto's `@bind`, or a form
// field of Google Colab (`#@param`), becomes an input of its step, and the line that made it a line of code with the
// input's value. The panel loads the packages the notebook loads. Code in another language than Julia is kept as it is
// written; a step has code in one language, so that a cell in another opens a sub-step.

import { localize } from '../../../../../nls.js';
import { runnableSql, sqlAssignedName } from '../../../databases/common/duckdbSql.js';
import { languageId, languageName, lineComment } from './codeLanguages.js';
import { closingBracket, foldOut, foldParts, foldRanges } from './foldOuts.js';
import type { IPanelLayout } from './model.types.js';
import { panelTomlText } from './panelToml.js';
import { theoremsInWords } from './theorems.js';
import { IPanelMatrix, matrixOf, matrixText, rangeText, TomlValue } from './tomlPanelData.js';

/**
 * A cell of a Jupyter notebook, as nbformat 4 writes it, the label Open as Notebook gives it in its metadata (`pollis`),
 * and its language where it is not the notebook's, as VS Code writes it (`vscode.languageId`).
 */
export interface IJupyterCell {
	readonly cell_type?: string;
	readonly source?: string | readonly string[];
	/** The images attached to a Markdown cell, by their names, each by its type, in base64. */
	readonly attachments?: Readonly<Record<string, Readonly<Record<string, string>>>>;
	readonly metadata?: { readonly pollis?: unknown; readonly vscode?: { readonly languageId?: unknown } };
	/** Of a cell of a Pluto notebook whose cells do not run in the order shown: its place in the order in which they run. Not in a Jupyter file. */
	readonly runOrder?: number;
}

/**
 * A Jupyter notebook, as nbformat 4 writes it: its cells, the language of its kernel, and the panel Open as Notebook
 * made it from (`pollis`).
 */
export interface IJupyterNotebook {
	readonly cells?: readonly IJupyterCell[];
	readonly metadata?: {
		readonly kernelspec?: { readonly language?: string; readonly name?: string };
		readonly language_info?: { readonly name?: string };
		readonly pollis?: unknown;
	};
}

/** A panel made from a notebook: its id, title and TOML, and what the import changed or left out, for the user to check. */
export interface INotebookPanel {
	readonly id: string;
	readonly title: string;
	readonly toml: string;
	readonly notes: readonly string[];
	/** The packages the code loads that Powered by has no link for, which the General registry may give. */
	readonly unlinked?: readonly string[];
}

/** The language of a notebook's kernel, as the editor's id, `julia` or `python`; undefined when the notebook does not say. */
export function notebookLanguage(notebook: IJupyterNotebook): string | undefined {
	return languageId(notebook.metadata?.language_info?.name || notebook.metadata?.kernelspec?.language || notebook.metadata?.kernelspec?.name);
}

/** A cell that is SQL by its first line, `%%sql`, in a notebook of another language: that line, with nothing after it. */
const SQL_MAGIC = /^\s*%%sql[ \t]*(?:\n|$)/;

/** The language of a code cell of a notebook in `language`: its own, where it has one, else the notebook's, else Julia. */
export function cellLanguage(cell: IJupyterCell, language: string | undefined): string {
	const own = cell.metadata?.vscode?.languageId;
	return SQL_MAGIC.test(cellSource(cell)) ? 'sql' : languageId(typeof own === 'string' ? own : undefined) ?? language ?? 'julia';
}

/** The languages of the code of a notebook, in the order of its cells; the notebook's own when it has no code. */
export function notebookLanguages(notebook: IJupyterNotebook): string[] {
	const language = notebookLanguage(notebook);
	const ofCells = (notebook.cells ?? []).filter(cell => cell.cell_type === 'code' && cellSource(cell).trim()).map(cell => cellLanguage(cell, language));
	return ofCells.length ? [...new Set(ofCells)] : [language ?? 'julia'];
}

// ── The notebook as a sequence of headings, texts and code ──────────────────────────────────

export type NotebookBlock =
	| { readonly kind: 'heading'; readonly level: number; readonly text: string }
	| { readonly kind: 'text'; readonly text: string }
	| { readonly kind: 'code'; readonly code: string; readonly language: string; readonly title?: string; readonly markdown?: string; readonly runOrder?: number };

/** The cells of a notebook as headings, texts and code; the lines left out of its Julia code are counted in `dropped`. */
export function notebookBlocks(notebook: IJupyterNotebook, dropped: { count: number }): NotebookBlock[] {
	const language = notebookLanguage(notebook);
	return (notebook.cells ?? []).flatMap((cell): NotebookBlock[] =>
		cell.cell_type === 'markdown' ? markdownBlocks(cellSource(cell))
			: cell.cell_type === 'code' ? codeBlocks(cellSource(cell), cellLanguage(cell, language), dropped).map(block => block.kind === 'code' && cell.runOrder ? { ...block, runOrder: cell.runOrder } : block)
				: []);
}

export function cellSource(cell: IJupyterCell): string {
	return (Array.isArray(cell.source) ? cell.source.join('') : typeof cell.source === 'string' ? cell.source : '').replace(/\r\n/g, '\n');
}

/** A Markdown cell as its headings and the texts between them; a `#` inside a fenced block of code is not a heading, and a heading inside a fold-out box stays in its text. */
function markdownBlocks(source: string): NotebookBlock[] {
	const blocks: NotebookBlock[] = [];
	let text: string[] = [];
	let fenced = false;
	const folds = foldRanges(source);
	let at = 0;
	const flush = () => {
		const joined = text.join('\n').trim();
		if (joined) {
			blocks.push({ kind: 'text', text: joined });
		}
		text = [];
	};
	for (const line of source.split('\n')) {
		if (/^\s*(```|~~~)/.test(line)) {
			fenced = !fenced;
		}
		const folded = folds.some(fold => at >= fold.start && at < fold.end);
		at += line.length + 1;
		const heading = fenced || folded ? null : /^(?<hashes>#{1,6})\s+(?<text>.+?)\s*#*\s*$/.exec(line);
		if (heading?.groups) {
			flush();
			blocks.push({ kind: 'heading', level: heading.groups.hashes.length, text: plainText(heading.groups.text) });
		} else {
			text.push(line);
		}
	}
	flush();
	return blocks;
}

/**
 * A code cell: in another language than Julia, its code, as it is written; in Julia, its code, its title from Colab's
 * `#@title`, and the text of its `#@markdown` lines, the text of its step; the lines of IPython's magics (`%`) and shell commands (`!ls`, `!pip install`) are left out, and counted in `dropped`.
 */
function codeBlocks(source: string, language: string, dropped: { count: number }): NotebookBlock[] {
	if (language !== 'julia') {
		const written = (language === 'sql' ? source.replace(SQL_MAGIC, '') : source).replace(/^\s*\n|\s+$/g, '');
		return written ? [{ kind: 'code', code: written, language }] : [];
	}
	let title: string | undefined;
	const markdown: string[] = [];
	const code: string[] = [];
	for (const line of source.split('\n')) {
		const titled = /^\s*#\s*@title\s+(?<title>.*?)\s*(?:\{.*\})?\s*$/.exec(line);
		const marked = /^\s*#\s*@markdown\s?(?<text>.*)$/.exec(line);
		if (titled?.groups) {
			title = titled.groups.title.replace(/^["']|["']$/g, '').trim() || undefined;
		} else if (marked?.groups) {
			markdown.push(marked.groups.text);
		} else if (/^\s*%/.test(line) || /^\s*!\s*[A-Za-z][\w.-]*(?:\s|$)/.test(line)) {
			// A magic, or a shell command (`!pip install`); a line of Julia may start with `!`, as `!isempty(x) && ...`
			dropped.count++;
		} else {
			code.push(line);
		}
	}
	const text = markdown.join('\n').trim();
	const joined = code.join('\n').replace(/^\s*\n|\s+$/g, '');
	return joined || title || text ? [{ kind: 'code', code: joined, language, ...(title ? { title } : {}), ...(text ? { markdown: text } : {}) }] : [];
}

/**
 * Markdown as the plain text of a panel: paragraphs between blank lines, each item of a list a paragraph of its own;
 * names in backticks kept, which the panel shows in yellow; theorems named, as `Theorem (Name).`; images and HTML tags left out, a link's text kept.
 */
export function plainText(markdown: string): string {
	return theoremsInWords(markdown)
		.replace(/!\[[^\]]*\]\([^)]*\)/g, '')
		.replace(/\[(?<text>[^\]]+)\]\([^)]*\)/g, '$<text>')
		.replace(/<br\s*\/?>/gi, '\n')
		.replace(/(?<code>`[^`\n]+`)|<\/?[A-Za-z][^>]*>/g, (_, code?: string) => code ?? '')
		.replace(/\*\*(?<text>[^*]+)\*\*/g, '$<text>')
		.replace(/__(?<text>[^_]+)__/g, '$<text>')
		.replace(/(?<![*\w])\*(?<text>[^*\s][^*]*?)\*(?![*\w])/g, '$<text>')
		.replace(/(?<=^|[\s("'\u201c\u2018])_(?<text>[^_\s`${](?:[^_`$]*[^_\s`$])?)_(?=$|[\s.,;:!?)"'\u201d\u2019])/gm, '$<text>')
		.replace(/^\s*(```|~~~).*$/gm, '')
		.replace(/^\s*[-*+]\s+/gm, '\n\u2022 ')
		.replace(/^\s*(?<number>\d+[.)])\s+/gm, '\n$<number> ')
		.replace(/^>\s?/gm, '')
		.replace(/\n{3,}/g, '\n\n')
		.trim();
}

/** Markdown as the text of a step: plain text, but for its fold-out boxes, which stay boxes, with the fenced code in them. */
function stepText(markdown: string): string {
	return foldParts(markdown).map(part => {
		if (part.kind === 'text') {
			return plainText(part.text);
		}
		const inside = part.text.split(/(^[ \t]*```[\s\S]*?^[ \t]*```[ \t]*$)/m).map((text, index) => index % 2 ? text.trim() : stepText(text.replace(/^#{1,6}\s+/gm, ''))).filter(Boolean);
		return foldOut(plainText(part.title.replace(/<\/?code>/gi, '`')), inside.join('\n\n'), part.open);
	}).filter(Boolean).join('\n\n');
}

// ── Steps ───────────────────────────────────────────────────────────────────────────────────

/** A step or sub-step as the import gathers it, before its code is read for inputs and packages. */
interface IGatheredStep {
	title: string;
	part?: string;
	readonly texts: string[];
	readonly codes: string[];
	/** The place of each of its codes in the order in which they run, where the notebook's cells have one. */
	readonly runOrders: number[];
	/** The language of its code; none, while it has no code. */
	language?: string;
	readonly substeps: IGatheredStep[];
	/** Made by the import for code before the first heading of a step: left out when it ends up empty. */
	readonly made?: boolean;
}

/** A step with the title of its heading, without the number Open as Notebook writes before it (`Step 2.1: `), which the panel gives. */
function newStep(title: string, made = false): IGatheredStep {
	return { title: title.replace(/^Step\s+\d+(?:\.\d+)*\s*[:.\u2013-]\s*/i, '') || title, texts: [], codes: [], runOrders: [], substeps: [], ...(made ? { made } : {}) };
}

/** A heading that names the references of the notebook, which become those of the panel rather than a step. */
export const REFERENCES_HEADING = /^(references|bibliography|works cited|literature)$/i;

/** The first comment of code in `language`, as `# Load the data`, or Colab's title of the cell (`#@title`), which names a step that has no heading. */
function firstComment(code: string, language: string): string | undefined {
	const titled = language === 'python' ? /^\s*#\s*@title\s+(?<title>[^{\n]*[^{\s])/m.exec(code) : null;
	const comment = titled ? null : new RegExp(`^\\s*${lineComment(language)}\\s*(?<text>[^@\\s|].*?)\\s*$`, 'm').exec(code);
	return titled?.groups?.title ?? comment?.groups?.text;
}

/** The title of a sub-step the import makes for code with no comment that names it: the packages it loads, what it defines, or else its first line. */
function codeTitle(code: string, language: string): string {
	const lines = code.split('\n').map(line => line.trim()).filter(Boolean);
	if (language !== 'julia' || !lines.length) {
		return languageName(language);
	}
	if (lines.every(line => /^(?:using|import)\s/.test(line))) {
		return localize('notebookPanel.loadPackages', "Load Packages");
	}
	const defined = /^(?:const\s+)?(?<name>[\p{L}_][\p{L}\p{N}_!]*)\s*(?:\([^=]*\)\s*)?=(?![=>])/u.exec(lines[0]) ?? /^(?:@\w+\s+)*(?:function|macro|(?:mutable\s+)?struct)\s+(?<name>[\p{L}_][\p{L}\p{N}_!]*)/u.exec(lines[0]);
	return defined?.groups ? localize('notebookPanel.define', "Define {0}", defined.groups.name) : lines[0].length > 60 ? `${lines[0].slice(0, 59)}\u2026` : lines[0];
}

/**
 * The runs of the code cells whose places in the running order are given: for each place, the number of its run. A run
 * is of cells between the same two of the blocks that `starts` a step, with no cell of another step running among them,
 * so that they can be one box of the panel, run at once.
 */
function runsOfCode(blocks: readonly NotebookBlock[], starts: (block: NotebookBlock) => boolean): Map<number, number> {
	let step = 0;
	const cells: { readonly place: number; readonly step: number }[] = [];
	for (const block of blocks) {
		step += starts(block) ? 1 : 0;
		if (block.kind === 'code' && block.runOrder) {
			cells.push({ place: block.runOrder, step });
		}
	}
	const runs = new Map<number, number>();
	let run = 0;
	cells.sort((a, b) => a.place - b.place).forEach((cell, index) => {
		run += index && cells[index - 1].step !== cell.step ? 1 : 0;
		runs.set(cell.place, run);
	});
	return runs;
}

/** Whether `value` can be a string of the TOML: a block of `'''` or of `"""` ends at the first line that is only its quotes. */
export function isTomlText(value: string): boolean {
	const lines = value.split('\n').map(line => line.trimEnd());
	return !(lines.includes(`'''`) && lines.includes('"""'));
}

// ── Inputs ──────────────────────────────────────────────────────────────────────────────────

/** An input of a step, as the panel's TOML writes it. */
export interface IPanelInput {
	readonly id: string;
	readonly label: string;
	readonly kind?: 'select' | 'radio' | 'checkbox' | 'slider' | 'range' | 'number' | 'textarea' | 'multiple' | 'tags' | 'matrix' | 'date' | 'time' | 'color';
	readonly default?: string;
	/** Of a file input: the extensions of the files it takes, `*` for any. */
	readonly fileTypes?: readonly string[];
	readonly min?: number;
	readonly max?: number;
	readonly increment?: number;
	readonly playInterval?: number;
	readonly playRepeat?: boolean;
	readonly options?: readonly { readonly value: string; readonly label: string }[];
}

/** The parts of `text` between its commas, or any other of `separators`, those inside brackets and strings kept together. */
function splitTopLevel(text: string, separators = ','): string[] {
	const parts: string[] = [];
	let depth = 0;
	let quote = '';
	let current = '';
	for (let index = 0; index < text.length; index++) {
		const character = text[index];
		if (quote) {
			current += character;
			if (character === '\\') {
				current += text[++index] ?? '';
			} else if (character === quote) {
				quote = '';
			}
			continue;
		}
		if (character === '"' || character === `'`) {
			quote = character;
		} else if ('([{'.includes(character)) {
			depth++;
		} else if (')]}'.includes(character)) {
			depth--;
		} else if (separators.includes(character) && depth === 0) {
			parts.push(current.trim());
			current = '';
			continue;
		}
		current += character;
	}
	if (current.trim()) {
		parts.push(current.trim());
	}
	return parts;
}

/** The text of a string literal, or undefined when `source` is not one. */
function stringLiteral(source: string): string | undefined {
	const literal = /^(?<quote>"|')(?<text>.*)\k<quote>$/s.exec(source.trim());
	return literal?.groups ? literal.groups.text.replace(/\\(?<character>["'\\$nt])/g, (_, character: string) => character === 'n' ? '\n' : character === 't' ? '\t' : character) : undefined;
}

/** A number written as Julia or Python writes it, or undefined. */
function numberLiteral(source: string): number | undefined {
	const value = source.trim().replace(/_/g, '');
	return /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(value) ? Number(value) : undefined;
}

/** A range `a:b` or `a:s:b` of numbers: its first and last values and its increment. */
function rangeLiteral(source: string): { readonly min: number; readonly max: number; readonly increment: number } | undefined {
	const parts = source.trim().split(':');
	const numbers = parts.map(numberLiteral);
	if ((parts.length !== 2 && parts.length !== 3) || numbers.some(value => value === undefined)) {
		return undefined;
	}
	const [min, middle, last] = numbers as number[];
	return parts.length === 2 ? { min, max: middle, increment: 1 } : { min, max: last, increment: middle };
}

/** The positional arguments and the keywords of a call's arguments. */
function callArguments(text: string): { readonly positional: string[]; readonly keywords: Map<string, string> } {
	const positional: string[] = [];
	const keywords = new Map<string, string>();
	for (const argument of splitTopLevel(text, ',;')) {
		const keyword = /^(?<name>[A-Za-z_]\w*)\s*=(?!=)\s*(?<value>.+)$/s.exec(argument);
		if (keyword?.groups) {
			keywords.set(keyword.groups.name, keyword.groups.value.trim());
		} else {
			positional.push(argument);
		}
	}
	return { positional, keywords };
}

/** The choices of a vector literal, each `value => label` or a value, as an input's options, and whether all their values are strings. */
function vectorChoices(source: string): { readonly options: { value: string; label: string }[]; readonly strings: boolean } | undefined {
	const vector = /^\[(?<items>.*)\]$/s.exec(source.trim());
	if (!vector?.groups) {
		return undefined;
	}
	const pairs = splitTopLevel(vector.groups.items).map(item => {
		const pair = /^(?<value>"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[^"'=]+?)\s*=>\s*(?<label>.+)$/s.exec(item);
		return pair?.groups ? { value: pair.groups.value.trim(), label: pair.groups.label.trim() } : { value: item, label: undefined };
	});
	const strings = pairs.every(pair => stringLiteral(pair.value) !== undefined);
	return {
		strings,
		options: pairs.map(pair => {
			const value = strings ? stringLiteral(pair.value)! : pair.value;
			return { value, label: (pair.label !== undefined ? stringLiteral(pair.label) ?? pair.label : undefined) ?? value };
		}),
	};
}

/** The label of an input from its variable: `n_epochs` and `nEpochs` as `N Epochs`. */
function inputLabel(name: string): string {
	return name.replace(/_+/g, ' ').replace(/(?<lower>[a-z\d])(?<upper>[A-Z])/g, '$<lower> $<upper>').trim().split(/\s+/).map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
}

/** The most choices of a MultiSelect or MultiCheckBox shown as tick boxes: more are found by typing, each one picked a tag. */
const MOST_TICK_BOXES = 10;

/** The last tick of a clock that has none of its own in the notebook. */
const ENDLESS_CLOCK_TICKS = 100;

/** The ids of the inputs of the panel, each unique; `model` is the panel's own placeholder, so no input has it. */
export class InputIds {
	/** The variables of the clocks without a last tick, which the panel gives one. */
	readonly endlessClocks: string[] = [];
	private readonly used = new Set<string>(['model']);

	take(name: string): string {
		const base = /^[A-Za-z_]\w*$/.test(name) ? name : 'input';
		let id = base;
		for (let count = 2; this.used.has(id); count++) {
			id = `${base}${count}`;
		}
		this.used.add(id);
		return id;
	}
}

/** The lines of code that give a variable the value of its input: a string's in quotes, a tick box's as true or false. */
function valueLines(indent: string, name: string, id: string, form: ValueForm): string[] {
	const value = `{{${id}}}`;
	switch (form) {
		case 'boolean':
			return [`{{?${id}=yes}}${indent}${name} = true`, `{{?${id}=no}}${indent}${name} = false`];
		case 'string':
			return [`${indent}${name} = "${value}"`];
		// A text of several lines: the panel writes its value one line for each of its lines, here inside a raw string
		case 'lines':
			return [`${indent}${name} = chomp(raw"""`, value, `""")`];
		case 'list':
			return [`${indent}${name} = [${value}]`];
		case 'date':
		case 'datetime':
		case 'time':
			return [`${indent}using Dates`, `${indent}${name} = ${form === 'date' ? 'Date' : form === 'datetime' ? 'DateTime' : 'Time'}("${value}")`];
		case 'colorant':
			return [`${indent}${name} = parse(Colorant, "${value}")`];
		// A file, as PlutoUI's FilePicker gives it: its name, its bytes and its type
		case 'file':
			return [`${indent}${name} = let path = expanduser(raw"${value}")`, `${indent}\tDict("name" => basename(path), "data" => read(path), "type" => "")`, `${indent}end`];
		default:
			return [`${indent}${name} = ${value}`];
	}
}

/**
 * How a line gives a variable its input's value: as it is (`raw`), in quotes, as true or false, as a text of several
 * lines, as a vector of the values ticked, as a date, a date and time or a time of Julia's Dates, as a colour of
 * Colors.jl, or as a file read as PlutoUI's FilePicker gives it.
 */
type ValueForm = 'raw' | 'string' | 'boolean' | 'lines' | 'list' | 'date' | 'datetime' | 'time' | 'colorant' | 'file';

/** An input made from a widget of `@bind` or a field of `#@param`, and the lines of code that replace the line. */
interface IReadInput {
	/** The input; none for a widget that only makes its cell run again, whose first value the line gives. */
	readonly input?: IPanelInput;
	readonly lines: string[];
	/** Packages the lines need, beside those the code loads. */
	readonly packages?: readonly string[];
}

/** File extensions by the media types PlutoUI's FilePicker accepts (`MIME"image/*"()`): any file for a type not listed. */
const MEDIA_TYPES: Readonly<Record<string, readonly string[]>> = {
	'image/*': ['png', 'jpg', 'jpeg', 'gif', 'webp', 'tif', 'tiff', 'bmp', 'svg'],
	'image/png': ['png'],
	'image/jpeg': ['jpg', 'jpeg'],
	'image/svg+xml': ['svg'],
	'text/*': ['txt', 'csv', 'tsv', 'md', 'json', 'toml'],
	'text/plain': ['txt'],
	'text/csv': ['csv'],
	'application/json': ['json'],
	'application/pdf': ['pdf'],
	'audio/*': ['wav', 'mp3', 'ogg', 'flac'],
	'video/*': ['mp4', 'webm', 'mov'],
};

/** The extensions of the files a FilePicker takes, from the media types and extensions it lists; `*` when it lists none or one not known. */
function filePickerTypes(source: string): string[] {
	const accepted = [...source.matchAll(/MIME(?:"(?<literal>[^"]+)"\(\)|\("(?<called>[^"]+)"\))|"(?<extension>\.\w+)"/g)];
	if (!accepted.length) {
		return ['*'];
	}
	const types = accepted.flatMap(match => match.groups!.extension ? [match.groups!.extension.slice(1).toLowerCase()] : MEDIA_TYPES[match.groups!.literal ?? match.groups!.called] ?? ['*']);
	return types.includes('*') ? ['*'] : [...new Set(types)];
}

/** A date written as Julia writes it, `Date(2026, 12, 16)`, as `2026-12-16`; a time, `Time(14, 30)`, as `14:30`. */
function dateLiteral(source: string | undefined, time: boolean): string | undefined {
	const parts = /^(?:Dates\.)?(?:Date|DateTime|Time)\((?<parts>[\d,\s]+)\)$/.exec(source?.trim() ?? '')?.groups?.parts.split(',').map(part => part.trim().padStart(2, '0'));
	if (!parts) {
		return stringLiteral(source ?? '');
	}
	return time ? `${parts[0]}:${parts[1] ?? '00'}` : `${parts[0].padStart(4, '0')}-${parts[1] ?? '01'}-${parts[2] ?? '01'}`;
}

/** A matrix as an input, a field for each of its numbers, within `bounds` where the notebook gives them. */
function matrixInput(indent: string, name: string, label: string, matrix: IPanelMatrix, ids: InputIds, bounds?: Pick<IPanelInput, 'min' | 'max' | 'increment'>): IReadInput {
	const id = ids.take(name);
	return { input: { id, label, kind: 'matrix', ...bounds, default: matrixText(matrix) }, lines: valueLines(indent, name, id, 'raw') };
}

/**
 * `@bind name Widget(...)`, with PlutoUI's widgets: Slider, NumberField and Scrubbable of a range or a vector, a value
 * or a list of choices; Scrubbable of a matrix, a matrix of numbers; TextField of one line or several, and PasswordField; Select, Radio, MultiSelect and
 * MultiCheckBox; CheckBox; DateField, DatePicker, TimeField and TimePicker; ColorStringPicker and ColorPicker;
 * RangeSlider, a slider with two ends; FilePicker; Clock, a slider that its Play button moves; and the widget inside `confirm`. Button, LabelButton and
 * CounterButton, which only make their cell run again, as Run does in a panel, give their first value. Another widget is left as code, undefined.
 */
function bindInput(indent: string, name: string, widget: string, args: string, ids: InputIds): IReadInput | undefined {
	const { positional, keywords } = callArguments(args);
	const first = positional[0] ?? '';
	const defaultSource = keywords.get('default');
	const label = inputLabel(name);
	// confirm(widget): the widget, whose step runs only when Run is pressed
	if (widget === 'confirm') {
		const inner = /^(?:PlutoUI\.)?(?<widget>[A-Za-z]\w*)\((?<args>.*)\)$/s.exec(first.trim());
		return inner?.groups ? bindInput(indent, name, inner.groups.widget, inner.groups.args, ids) : undefined;
	}
	// The widgets that make their cell run again: their first value, the label of a button or a count of 0
	if (widget === 'Button' || widget === 'LabelButton') {
		return { lines: [`${indent}${name} = ${first ? first : '"Click"'}`] };
	}
	if (widget === 'CounterButton') {
		return { lines: [`${indent}${name} = 0`] };
	}
	if (widget === 'Clock') {
		// Its ticks, 1, 2, 3 and on, as the values of a slider that Play moves at the clock's own pace
		const interval = numberLiteral(keywords.get('interval') ?? first) ?? 1;
		const last = numberLiteral(keywords.get('max_value') ?? positional[3] ?? '');
		if (last === undefined) {
			ids.endlessClocks.push(name);
		}
		const id = ids.take(name);
		return {
			input: { id, label, kind: 'slider', min: 1, max: last ?? ENDLESS_CLOCK_TICKS, increment: 1, playInterval: interval, ...(keywords.get('repeat') === 'true' ? { playRepeat: true } : {}), default: '1' },
			lines: valueLines(indent, name, id, 'raw'),
		};
	}
	if (widget === 'Scrubbable') {
		// Of a matrix, a number for each of its elements; a vector is the values of one number
		const bounds = rangeLiteral(keywords.get('values') ?? '');
		const matrix = matrixOf(first, bounds?.increment);
		if (matrix && !matrix.vector) {
			return matrixInput(indent, name, label, matrix, ids, bounds);
		}
		const range = rangeLiteral(first);
		const initial = numberLiteral(defaultSource ?? '') ?? (range ? range.min : numberLiteral(first));
		const choices = range ? undefined : vectorChoices(first);
		if (choices) {
			const id = ids.take(name);
			return { input: { id, label, kind: 'select', options: choices.options, default: choices.options[0]?.value }, lines: valueLines(indent, name, id, choices.strings ? 'string' : 'raw') };
		}
		if (initial === undefined) {
			return undefined;
		}
		const id = ids.take(name);
		return { input: { id, label, kind: 'number', ...(range ?? {}), default: String(initial) }, lines: valueLines(indent, name, id, 'raw') };
	}
	if (widget === 'MultiSelect' || widget === 'MultiCheckBox') {
		const choices = vectorChoices(first);
		if (!choices) {
			return undefined;
		}
		// Each value as Julia writes it, a string in its quotes, so that the values ticked are the elements of a vector
		const julia = (value: string) => choices.strings ? `"${value.replace(/[\\"$]/g, '\\$&')}"` : value;
		const ticked = vectorChoices(defaultSource ?? '')?.options.map(option => julia(option.value)) ?? [];
		const id = ids.take(name);
		return { input: { id, label, kind: choices.options.length > MOST_TICK_BOXES ? 'tags' : 'multiple', options: choices.options.map(option => ({ value: julia(option.value), label: option.label })), default: ticked.join(', ') }, lines: valueLines(indent, name, id, 'list') };
	}
	if (widget === 'DateField' || widget === 'DatePicker') {
		const id = ids.take(name);
		const initial = dateLiteral(defaultSource, false) ?? new Date().toISOString().slice(0, 10);
		return { input: { id, label, kind: 'date', default: initial }, lines: valueLines(indent, name, id, widget === 'DateField' ? 'datetime' : 'date') };
	}
	if (widget === 'TimeField' || widget === 'TimePicker') {
		const id = ids.take(name);
		return { input: { id, label, kind: 'time', default: dateLiteral(defaultSource, true) ?? '12:00' }, lines: valueLines(indent, name, id, 'time') };
	}
	if (widget === 'ColorStringPicker' || widget === 'ColorPicker') {
		const id = ids.take(name);
		const initial = stringLiteral(defaultSource ?? '') ?? '#000000';
		return widget === 'ColorPicker'
			? { input: { id, label, kind: 'color', default: initial }, lines: valueLines(indent, name, id, 'colorant'), packages: ['Colors'] }
			: { input: { id, label, kind: 'color', default: initial }, lines: valueLines(indent, name, id, 'string') };
	}
	if (widget === 'FilePicker') {
		const id = ids.take(name);
		return { input: { id, label, fileTypes: filePickerTypes(args) }, lines: valueLines(indent, name, id, 'file') };
	}
	if (widget === 'Slider' || widget === 'NumberField') {
		const range = rangeLiteral(first);
		if (range) {
			const id = ids.take(name);
			const initial = defaultSource !== undefined ? numberLiteral(defaultSource) : undefined;
			return { input: { id, label, kind: widget === 'Slider' ? 'slider' : 'number', ...range, default: String(initial ?? range.min) }, lines: valueLines(indent, name, id, 'raw') };
		}
		const choices = vectorChoices(first);
		if (choices) {
			const id = ids.take(name);
			return { input: { id, label, kind: 'select', options: choices.options, default: defaultSource !== undefined ? stringLiteral(defaultSource) ?? defaultSource : choices.options[0]?.value }, lines: valueLines(indent, name, id, choices.strings ? 'string' : 'raw') };
		}
		return undefined;
	}
	if (widget === 'RangeSlider') {
		const range = rangeLiteral(first);
		if (!range || !(range.increment > 0)) {
			return undefined;
		}
		// The ends chosen at first: those of `default`, or `left` and `right`, as it named them before
		const chosen = rangeLiteral(defaultSource ?? '');
		const low = numberLiteral(keywords.get('left') ?? '') ?? chosen?.min ?? range.min;
		const high = numberLiteral(keywords.get('right') ?? '') ?? chosen?.max ?? range.max;
		const id = ids.take(name);
		return { input: { id, label, kind: 'range', ...range, default: rangeText(low, high, range.increment) }, lines: valueLines(indent, name, id, 'raw') };
	}
	if (widget === 'Select' || widget === 'Radio') {
		const choices = vectorChoices(first);
		if (!choices) {
			return undefined;
		}
		const id = ids.take(name);
		const initial = defaultSource !== undefined ? stringLiteral(defaultSource) ?? defaultSource : choices.options[0]?.value;
		return { input: { id, label, kind: widget === 'Select' ? 'select' : 'radio', options: choices.options, ...(initial !== undefined ? { default: initial } : {}) }, lines: valueLines(indent, name, id, choices.strings ? 'string' : 'raw') };
	}
	if (widget === 'TextField' || widget === 'PasswordField') {
		const id = ids.take(name);
		const initial = defaultSource !== undefined ? stringLiteral(defaultSource) ?? '' : '';
		// TextField((columns, rows)) of more than one row: a text area, its lines kept
		const rows = /^\(\s*\d+\s*,\s*(?<rows>\d+)\s*\)$/.exec(first.trim())?.groups?.rows;
		if (widget === 'TextField' && rows && Number(rows) > 1) {
			return { input: { id, label, kind: 'textarea', ...(initial ? { default: initial } : {}) }, lines: valueLines(indent, name, id, 'lines') };
		}
		return { input: { id, label, ...(initial ? { default: initial } : {}) }, lines: valueLines(indent, name, id, 'string') };
	}
	if (widget === 'CheckBox') {
		const id = ids.take(name);
		return { input: { id, label, kind: 'checkbox', default: defaultSource === 'true' ? 'yes' : 'no' }, lines: valueLines(indent, name, id, 'boolean') };
	}
	return undefined;
}

/**
 * `name = value #@param ...`, a form field of Google Colab: a slider (`{type:"slider", min, max, step}`), a number
 * (`integer`, `number`), a string, a date, a tick box (`boolean`), a list of choices (`["a", "b"]`, a text field when
 * `allow-input` is true), or, with nothing after it or `{type:"raw"}`, a value taken as it is written, a matrix of numbers
 * (`[1 2; 3 4]`) as a field for each.
 */
function paramInput(indent: string, name: string, value: string, spec: string, ids: InputIds): IReadInput {
	const label = inputLabel(name);
	const matrix = /^(?:\{\s*["']?type["']?\s*:\s*["']raw["']\s*\})?\s*$/.test(spec) ? matrixOf(value) : undefined;
	if (matrix && !matrix.vector) {
		return matrixInput(indent, name, label, matrix, ids);
	}
	const id = ids.take(name);
	const option = (key: string) => new RegExp(`["']?${key}["']?\\s*:\\s*(?<value>"[^"]*"|'[^']*'|[^,}\\s]+)`).exec(spec)?.groups?.value;
	const type = stringLiteral(option('type') ?? '') ?? option('type');
	const asString = stringLiteral(value);
	const list = /^\s*(?<list>\[.*?\])/.exec(spec)?.groups?.list;
	const choices = list ? vectorChoices(list) : undefined;
	if (choices && option('allow-input') !== 'true') {
		return { input: { id, label, kind: 'select', options: choices.options, default: asString ?? value }, lines: valueLines(indent, name, id, choices.strings ? 'string' : 'raw') };
	}
	if (type === 'slider') {
		const min = numberLiteral(option('min') ?? '') ?? 0;
		const max = numberLiteral(option('max') ?? '') ?? 100;
		const increment = numberLiteral(option('step') ?? '') ?? 1;
		return { input: { id, label, kind: 'slider', min, max, increment, default: String(numberLiteral(value) ?? min) }, lines: valueLines(indent, name, id, 'raw') };
	}
	if (type === 'integer' || type === 'number') {
		return { input: { id, label, kind: 'number', ...(type === 'integer' ? { increment: 1 } : {}), default: String(numberLiteral(value) ?? 0) }, lines: valueLines(indent, name, id, 'raw') };
	}
	if (type === 'boolean') {
		return { input: { id, label, kind: 'checkbox', default: /^true$/i.test(value.trim()) ? 'yes' : 'no' }, lines: valueLines(indent, name, id, 'boolean') };
	}
	if (type === 'date') {
		return { input: { id, label, kind: 'date', ...(asString ? { default: asString } : {}) }, lines: valueLines(indent, name, id, 'string') };
	}
	if (type === 'string' || (choices && asString !== undefined)) {
		return { input: { id, label, ...(asString ?? value ? { default: asString ?? value } : {}) }, lines: valueLines(indent, name, id, 'string') };
	}
	return { input: { id, label, default: value }, lines: valueLines(indent, name, id, 'raw') };
}

// ── Packages ────────────────────────────────────────────────────────────────────────────────

/** Julia's standard libraries, which come with Julia: never installed by a panel. */
const JULIA_STANDARD_LIBRARIES = new Set(['ArgTools', 'Artifacts', 'Base', 'Base64', 'CRC32c', 'Core', 'Dates', 'DelimitedFiles', 'Distributed', 'Downloads', 'FileWatching', 'Future', 'InteractiveUtils', 'JuliaSyntaxHighlighting', 'LazyArtifacts', 'LibCURL', 'LibGit2', 'Libdl', 'LinearAlgebra', 'Logging', 'Main', 'Markdown', 'Mmap', 'NetworkOptions', 'Pkg', 'Printf', 'Profile', 'REPL', 'Random', 'SHA', 'Serialization', 'SharedArrays', 'Sockets', 'SparseArrays', 'Statistics', 'StyledStrings', 'SuiteSparse', 'TOML', 'Tar', 'Test', 'UUIDs', 'Unicode']);

/** The modules of Julia that are no packages: Powered by leaves them out. */
const JULIA_MODULES = new Set(['Base', 'Core', 'Main']);

/** The standard libraries Julia keeps in its own repository, in its folder stdlib. */
const STANDARD_LIBRARIES_IN_JULIA = new Set(['Artifacts', 'Base64', 'CRC32c', 'Dates', 'FileWatching', 'Future', 'InteractiveUtils', 'LibGit2', 'Libdl', 'Logging', 'Markdown', 'Mmap', 'Printf', 'Profile', 'REPL', 'Random', 'Serialization', 'SharedArrays', 'Sockets', 'TOML', 'Test', 'UUIDs', 'Unicode']);

/** The standard libraries Julia takes from repositories of their own, as its files stdlib/*.version name them. */
const STANDARD_LIBRARY_REPOSITORIES: ReadonlyMap<string, string> = new Map([
	['ArgTools', 'https://github.com/JuliaIO/ArgTools.jl'],
	['DelimitedFiles', 'https://github.com/JuliaData/DelimitedFiles.jl'],
	['Distributed', 'https://github.com/JuliaLang/Distributed.jl'],
	['Downloads', 'https://github.com/JuliaLang/Downloads.jl'],
	['JuliaSyntaxHighlighting', 'https://github.com/JuliaLang/JuliaSyntaxHighlighting.jl'],
	['LazyArtifacts', 'https://github.com/JuliaPackaging/LazyArtifacts.jl'],
	['LibCURL', 'https://github.com/JuliaWeb/LibCURL.jl'],
	['LinearAlgebra', 'https://github.com/JuliaLang/LinearAlgebra.jl'],
	['NetworkOptions', 'https://github.com/JuliaLang/NetworkOptions.jl'],
	['Pkg', 'https://github.com/JuliaLang/Pkg.jl'],
	['SHA', 'https://github.com/JuliaCrypto/SHA.jl'],
	['SparseArrays', 'https://github.com/JuliaSparse/SparseArrays.jl'],
	['Statistics', 'https://github.com/JuliaStats/Statistics.jl'],
	['StyledStrings', 'https://github.com/JuliaLang/StyledStrings.jl'],
	['SuiteSparse', 'https://github.com/JuliaSparse/SuiteSparse.jl'],
	['Tar', 'https://github.com/JuliaIO/Tar.jl'],
]);

/** The link of a standard library, for Powered by. */
function standardLibraryLink(name: string): string | undefined {
	return STANDARD_LIBRARY_REPOSITORIES.get(name) ?? (STANDARD_LIBRARIES_IN_JULIA.has(name) ? `https://github.com/JuliaLang/julia/tree/master/stdlib/${name}` : undefined);
}

/** Packages whose widgets the panel's inputs replace: they leave the `using` lines. */
const WIDGET_PACKAGES = new Set(['PlutoUI', 'Interact']);

/**
 * The packages the code loads or installs: by name, with the link of those Pollis.packages installs from GitHub; and
 * the standard libraries it loads, which need no installing but which Powered by names.
 */
export class Packages {
	readonly names: string[] = [];
	readonly links = new Map<string, string>();
	readonly standard: string[] = [];

	add(name: string, link?: string): void {
		const bare = name.replace(/\.jl$/, '');
		if (!/^[A-Za-z]\w*$/.test(bare) || WIDGET_PACKAGES.has(bare) || bare === 'Pollis') {
			return;
		}
		if (JULIA_STANDARD_LIBRARIES.has(bare)) {
			if (!JULIA_MODULES.has(bare) && !this.standard.includes(bare)) {
				this.standard.push(bare);
			}
			return;
		}
		if (!this.names.includes(bare)) {
			this.names.push(bare);
		}
		if (link && /^https:\/\//.test(link)) {
			this.links.set(bare, link);
		}
	}

	/**
	 * The packages of Powered by, each with its link: one Pollis.packages installs from, one the General registry gives
	 * (`registry`), or a standard library's; those with none are left out.
	 */
	powered(registry?: ReadonlyMap<string, string>): { readonly name: string; readonly github: string }[] {
		return [...this.names, ...this.standard].flatMap(name => {
			const github = this.links.get(name) ?? registry?.get(name) ?? standardLibraryLink(name);
			return github ? [{ name, github }] : [];
		});
	}

	/** The packages with no link yet, for the General registry to give (`registry`, those it gave already). */
	unlinked(registry?: ReadonlyMap<string, string>): string[] {
		return this.names.filter(name => !this.links.has(name) && !registry?.has(name));
	}
}

/**
 * A line that loads packages, `using A, B` or `import A: f`, with the widget packages taken out: the line as it stays,
 * empty when nothing is left of it, and the packages added to `packages`.
 */
function loadingLine(line: string, packages: Packages): string {
	const statements = line.split(/;\s*/);
	const kept = statements.map(statement => {
		const loading = /^(?<indent>\s*)(?<verb>using|import)\s+(?<modules>.+?)\s*$/.exec(statement);
		if (!loading?.groups) {
			return statement;
		}
		const { indent, verb, modules } = loading.groups;
		const colon = modules.indexOf(':');
		const names = colon >= 0 ? [modules.slice(0, colon).trim()] : splitTopLevel(modules);
		const left = names.filter(module => {
			const root = /^(?<root>[A-Za-z]\w*)/.exec(module)?.groups?.root;
			if (root) {
				packages.add(root);
			}
			return !root || !WIDGET_PACKAGES.has(root);
		});
		if (!left.length) {
			return '';
		}
		return colon >= 0 || left.length === names.length ? statement : `${indent}${verb} ${left.join(', ')}`;
	}).filter(statement => statement.trim());
	return kept.join('; ');
}

/** Whether a line installs packages or manages environments, as `Pkg.add("A")` or `Pollis.packages(...)`: the panel does it. */
function installLine(line: string, packages: Packages): boolean {
	const trimmed = line.trim();
	if (/^Pollis\.packages\(/.test(trimmed)) {
		for (const pair of trimmed.matchAll(/"(?<name>[\w.]+)"(?:\s*=>\s*"(?<link>[^"]+)")?/g)) {
			// The keywords (forks, minimum) name packages already listed
			if (pair.index !== undefined && !/(?:forks|minimum)\s*=\s*\[[^\]]*$/.test(trimmed.slice(0, pair.index))) {
				packages.add(pair.groups!.name, pair.groups!.link);
			}
		}
		return true;
	}
	// A comment at the end of the line, `Pkg.activate("."); # ...`, is not a statement
	const statements = trimmed.replace(/\s*#[^"]*$/, '').split(/;\s*/).filter(statement => statement);
	const installs = statements.length > 0 && statements.every(statement => /^(?:using|import)\s+Pkg$/.test(statement) || /^(?:Pkg|Base\.Pkg)\.(?:add|activate|instantiate|status|update|resolve|precompile|develop|rm)\(/.test(statement));
	if (installs) {
		for (const statement of statements.filter(statement => /\.add\(/.test(statement))) {
			for (const name of statement.matchAll(/"(?<name>[\w.]+)"/g)) {
				packages.add(name.groups!.name);
			}
		}
	}
	return installs;
}

/** The widget of PlutoUI, as `@bind` has it, that stands for what `@manipulate` binds a variable to, and its label; undefined for one with none. */
function manipulatedWidget(source: string): { readonly widget: string; readonly label?: string } | undefined {
	const object = source.trim();
	// A slider of Interact starts in the middle of its range
	const slider = (range: string, initial: string | undefined) => {
		const read = rangeLiteral(range);
		if (!read || !(read.increment > 0)) {
			return undefined;
		}
		const count = Math.floor((read.max - read.min) / read.increment + 1e-9) + 1;
		const middle = Number((read.min + (Math.floor((count + 1) / 2) - 1) * read.increment).toPrecision(12));
		return `Slider(${range}; default = ${initial ?? middle})`;
	};
	const chosen = (choices: string, kind: 'Radio' | 'Select', initial: string | undefined) => {
		// Interact's dictionary has the labels as its keys, the widgets of PlutoUI the values first in their pairs
		const dictionary = /^(?:Ordered)?Dict\((?<pairs>.*)\)$/s.exec(choices.trim())?.groups?.pairs;
		const pairs = dictionary === undefined ? undefined : splitTopLevel(dictionary).map(pair => /^(?<label>"(?:[^"\\]|\\.)*")\s*=>\s*(?<value>.+)$/s.exec(pair)?.groups);
		if (pairs ? pairs.some(pair => !pair) : !vectorChoices(choices)) {
			return undefined;
		}
		const list = pairs ? `[${pairs.map(pair => `${pair!.value} => ${pair!.label}`).join(', ')}]` : choices;
		return `${kind}(${list}${initial !== undefined ? `; default = ${initial}` : ''})`;
	};
	const call = /^(?:Interact\.)?(?<name>[a-z]\w*)\((?<args>.*)\)$/s.exec(object)?.groups;
	const { positional, keywords } = callArguments(call?.args ?? '');
	const first = call ? positional[0] ?? '' : object;
	const initial = keywords.get('value');
	const named = (widget: string | undefined) => {
		const label = stringLiteral(keywords.get('label') ?? '');
		return widget ? { widget, ...(label ? { label } : {}) } : undefined;
	};
	const withDefault = (value: string | undefined) => value ? `default = ${value}` : '';
	switch (call?.name) {
		case undefined:
		case 'widget':
			if (rangeLiteral(first)) {
				return named(slider(first, initial));
			}
			if (/^(?:true|false)$/.test(first)) {
				return named(`CheckBox(${withDefault(first)})`);
			}
			if (numberLiteral(first) !== undefined) {
				// A number by itself: a field with no bounds
				return named(`Scrubbable(${first})`);
			}
			if (first.startsWith('"') && stringLiteral(first) !== undefined) {
				return named(`TextField(${withDefault(first)})`);
			}
			return named(/^(?:\[|(?:Ordered)?Dict\()/.test(first) ? chosen(first, 'Radio', initial) : undefined);
		case 'Date':
		case 'Time':
			return undefined;
		case 'slider':
			return named(slider(first, initial));
		case 'dropdown':
			return named(chosen(first, 'Select', initial));
		case 'togglebuttons':
		case 'radiobuttons':
			return named(chosen(first, 'Radio', initial));
		case 'checkboxes':
		case 'toggles':
			return named(vectorChoices(first) ? `MultiCheckBox(${first}${initial !== undefined ? `; default = ${initial}` : ''})` : undefined);
		case 'checkbox':
		case 'toggle':
			return named(`CheckBox(${withDefault(/^(?:true|false)$/.test(first) ? first : initial ?? 'false')})`);
		case 'textbox':
			return named(`TextField(${withDefault(initial)})`);
		case 'spinbox':
			return named(rangeLiteral(first) ? `NumberField(${first}${initial !== undefined ? `; default = ${initial}` : ''})` : initial !== undefined ? `Scrubbable(${initial})` : undefined);
		case 'datepicker':
			return named(`DatePicker(${withDefault(first || initial)})`);
		default:
			return undefined;
	}
}

/**
 * The code of a cell with `@manipulate for a = 1:10, b = ... end` of Interact.jl, at the start of a line, written as the
 * same widgets bound by `@bind`, then the lines inside it: the panel's inputs read the first, and Live runs the others
 * again when an input changes. The labels of its widgets are added to `labels`. The code stays as it is when a variable
 * is bound to something that is no widget of the panel, as an Observable.
 */
function withoutManipulate(code: string, labels: Map<string, string>): string {
	const start = /^@manipulate\s+(?:throttle\s*=\s*\S+\s+)?for\s+/m.exec(code);
	if (!start) {
		return code;
	}
	const rest = code.slice(start.index + start[0].length).split('\n');
	// The bindings go on while a line ends with a comma
	let last = 0;
	while (last < rest.length - 1 && /,\s*(?:#.*)?$/.test(rest[last])) {
		last++;
	}
	const end = rest.findIndex((line, index) => index > last && /^end\b/.test(line));
	if (end < 0) {
		return code;
	}
	const bindings = splitTopLevel(rest.slice(0, last + 1).map(line => line.replace(/,\s*#.*$/, ',')).join(' ')).map(binding => /^(?<name>[A-Za-z_]\w*)\s*(?:=|\bin\b|∈)\s*(?<object>.+)$/s.exec(binding)?.groups);
	const widgets = bindings.map(binding => binding && manipulatedWidget(binding.object));
	if (widgets.some(widget => !widget)) {
		return code;
	}
	widgets.forEach((widget, index) => {
		if (widget!.label) {
			labels.set(bindings[index]!.name, widget!.label);
		}
	});
	const body = rest.slice(last + 1, end);
	const indent = body.filter(line => line.trim()).reduce((least, line) => Math.min(least, /^\s*/.exec(line)![0].length), Infinity);
	return [
		...(start.index ? [code.slice(0, start.index).replace(/\n$/, '')] : []),
		...widgets.map((widget, index) => `@bind ${bindings[index]!.name} ${widget!.widget}`),
		...body.map(line => line.slice(Number.isFinite(indent) ? indent : 0)),
		...rest.slice(end + 1),
	].join('\n');
}

/** A line of a panel's code that gives a name the value of an input, as `valueLines` writes it: its name, or undefined. */
function inputName(line: string): string | undefined {
	const given = /^(?<when>\{\{\?[^}]*\}\})?\s*(?<name>[A-Za-z_]\w*)\s*=(?!=)(?<value>.*)$/.exec(line)?.groups;
	return given && (given.when || /\{\{\w+\}\}|chomp\(raw"""$/.test(given.value)) ? given.name : undefined;
}

/** Lines at the top level of code that define something, load packages or set a seed, and show nothing. */
const DEFINING_LINE = /^(?:using|import|export|function|(?:mutable\s+)?struct|macro|abstract|primitive|const|module)\b|^"""|^[A-Za-z_]\w*!?\([^=]*\)\s*=(?!=)|^(?:Random\.)?seed!\(/;

/** Whether code of a panel has something to show when it runs: it prints or displays, or its last statement gives a value; not when it only reads inputs, loads packages, or defines functions and types. */
function showsResult(code: string): boolean {
	if (/(?<![\w.])(?:print|println|printstyled|display|@show|@info|@printf)(?![\w!])/.test(code)) {
		return true;
	}
	// A string of several lines, as md""", on one; the raw one of an input, which gives the input's name its value, stays
	const lines = code.replace(/(?<!raw)"""[\s\S]*?"""/g, '""').split('\n').filter(line => line.trim() && !/^\s*#/.test(line));
	// The last line at the top level that starts a statement, not one that ends or goes on with it
	const last = lines.filter(line => /^[^\s)\]}]/.test(line) && !/^(?:end|else|elseif|catch|finally)\b/.test(line)).pop();
	return !!last && !/;\s*(?:#.*)?$/.test(lines[lines.length - 1]) && !DEFINING_LINE.test(last) && !inputName(last);
}

/** Code that has a widget of a notebook: of Pluto, of Colab's forms or of Interact.jl. */
const WIDGET = /@bind\s|#\s*@param\b|^@manipulate\b/m;

/**
 * The code of a cell that goes in a box with cells after it, with what its last statement gives in `display`, as the
 * notebook shows it under the cell: a box by itself shows only what its last line gives. The code stays as it is when
 * that statement gives a name its value, defines, prints or is a block, or ends with a semicolon.
 */
function displayedCell(code: string): string {
	const text = /(?:^|\n)(?<shown>md"""[\s\S]*?""")\s*$/.exec(code)?.groups?.shown;
	if (text) {
		return `${code.slice(0, code.lastIndexOf(text))}display(${text})`;
	}
	if (code.includes('"""')) {
		return code;
	}
	const lines = code.trimEnd().split('\n');
	const start = lines.reduce((last, line, index) => /^[^\s)\]}#]/.test(line) && !/^(?:end|else|elseif|catch|finally)\b/.test(line) ? index : last, -1);
	const statement = lines.slice(start).join('\n');
	// The statement without its strings and what is in its brackets
	let bare = statement.replace(/"(?:[^"\\]|\\.)*"/g, '');
	const comment = bare.includes('#');
	for (let inner = ''; inner !== bare;) {
		inner = bare;
		bare = bare.replace(/\([^()]*\)/g, '');
	}
	if (start < 0 || comment || /[;=]/.test(bare) || !/^[A-Za-z_][\w.]*!?(?:\(|$)/.test(statement) || DEFINING_LINE.test(statement)
		|| /^(?:if|for|while|let|begin|try|quote|print|println|printstyled|display|show)\b/.test(statement)) {
		return code;
	}
	return [...lines.slice(0, start), `display(${statement})`].join('\n');
}

/**
 * Which pieces of Julia code of a panel made from a notebook with widgets are live, in the order of `pieces`: those that
 * show a result and use the value of an input, or what code that uses one gives a value to, in the order in which the
 * code runs, as the cells that a widget runs again in Pluto. None in a notebook without widgets.
 */
export function liveCode(pieces: readonly { readonly code: string; readonly language?: string; readonly runOrder?: number }[]): boolean[] {
	const names = new Set<string>();
	const live = pieces.map(() => false);
	const order = [...pieces.keys()].sort((a, b) => (pieces[a].runOrder ?? a) - (pieces[b].runOrder ?? b));
	for (const index of order) {
		const { code, language } = pieces[index];
		if (language && language !== 'julia') {
			continue;
		}
		const lines = code.split('\n').filter(line => !/^\s*#/.test(line));
		lines.forEach(line => {
			const name = inputName(line);
			if (name) {
				names.add(name);
			}
		});
		// In strings too, where $name is its value; 2n is 2 times n
		const read = lines.filter(line => !inputName(line)).join('\n');
		if (![...names].some(name => new RegExp(`(?<![_\\p{L}][\\w\\p{L}]*|\\.)${name}(?![\\w\\p{L}!])`, 'u').test(read))) {
			continue;
		}
		live[index] = showsResult(code);
		// What it defines depends on the inputs too: variables, one or several on a line, and functions
		for (const defined of read.matchAll(/^(?:(?:const|global)\s+)?(?:(?<names>[A-Za-z_]\w*(?:\s*,\s*[A-Za-z_]\w*)*)\s*=(?!=)|(?:function\s+)?(?<called>[A-Za-z_]\w*!?)\()/gm)) {
			// A call at the start of a line defines nothing, but one of a function it changes the argument of, as push!, is rare
			const line = read.slice(defined.index, (read + '\n').indexOf('\n', defined.index));
			if (defined.groups!.names) {
				defined.groups!.names.split(',').forEach(name => names.add(name.trim()));
			} else if (/^function\s|^[A-Za-z_]\w*!?\([^=]*\)\s*=(?!=)/.test(line)) {
				names.add(defined.groups!.called.replace(/!$/, ''));
			}
		}
	}
	return live;
}

/** The lines of `code`, a widget bound over several lines (`@bind x Select([` and the lines to its last bracket) as one. */
function linesWithBinds(code: string): string[] {
	const lines = code.split('\n');
	for (let index = 0; index < lines.length; index++) {
		if (!/^\s*@bind\s+[A-Za-z_]\w*\s+[\w.]+\(/.test(lines[index])) {
			continue;
		}
		const rest = lines.slice(index).join('\n');
		const end = closingBracket(rest, rest.indexOf('('));
		const more = end < 0 ? 0 : rest.slice(0, end).split('\n').length - 1;
		lines.splice(index, more + 1, lines.slice(index, index + more + 1).join('\n'));
	}
	return lines;
}

/**
 * The code of a step as the panel runs it: lines that install packages left out, the widget packages taken out of
 * `using` lines, and each `@bind` and `#@param` line, and each widget of `@manipulate`, made into the line that reads its input. The step's inputs are
 * added to `inputs`, the variables of widgets left as code to `unbound`, and those of buttons, given their
 * first value, to `triggers`.
 */
export function panelCode(code: string, ids: InputIds, packages: Packages, labels: ReadonlyMap<string, string>, inputs: IPanelInput[], unbound: string[], triggers: string[]): string {
	const lines: string[] = [];
	const labelled = new Map(labels);
	const bound = withoutManipulate(code, labelled);
	// One left as code needs its package
	const manipulated = /^@manipulate\b.*?\bfor\s+(?<name>[\p{L}_][\p{L}\p{N}_]*)/mu.exec(bound)?.groups?.name;
	if (manipulated) {
		unbound.push(manipulated);
	}
	for (const line of linesWithBinds(bound)) {
		if (installLine(line, packages)) {
			continue;
		}
		const bind = /^(?<indent>\s*)@bind\s+(?<name>[A-Za-z_]\w*)\s+(?:PlutoUI\.)?(?<widget>[A-Za-z]\w*)\((?<args>.*)\)\s*;?\s*(?:#.*)?$/s.exec(line);
		if (bind?.groups) {
			const read = bindInput(bind.groups.indent, bind.groups.name, bind.groups.widget, bind.groups.args, ids);
			if (read) {
				if (read.input) {
					const label = labelled.get(bind.groups.name);
					inputs.push(label ? { ...read.input, label } : read.input);
				} else {
					triggers.push(bind.groups.name);
				}
				read.packages?.forEach(name => packages.add(name));
				lines.push(...read.lines);
			} else {
				unbound.push(bind.groups.name);
				lines.push(line);
			}
			continue;
		}
		// A widget of HTML, or bound in an expression: left as code
		const bound = /@bind\s+(?<name>\S+)/.exec(line);
		if (bound?.groups) {
			unbound.push(bound.groups.name);
		}
		const param = /^(?<indent>\s*)(?<name>[A-Za-z_]\w*)\s*=\s*(?<value>.*?)\s*#\s*@param\b\s*(?<spec>.*)$/.exec(line);
		if (param?.groups) {
			const read = paramInput(param.groups.indent, param.groups.name, param.groups.value, param.groups.spec, ids);
			inputs.push(read.input!);
			lines.push(...read.lines);
			continue;
		}
		if (/^\s*(?:using|import)\s/.test(line)) {
			const kept = loadingLine(line, packages);
			if (kept) {
				lines.push(kept);
			}
			continue;
		}
		lines.push(line);
	}
	// A line loading a package that the step's code already loads above it, as `using Dates` for each date, is left out
	const kept = lines.filter((line, index) => !/^\s*using \w+$/.test(line) || lines.findIndex(other => other.trim() === line.trim()) === index);
	return kept.join('\n').replace(/^\s*\n|\s+$/g, '').replace(/\n{3,}/g, '\n\n');
}

// ── References ──────────────────────────────────────────────────────────────────────────────

export interface IPanelReference {
	readonly authors: string;
	readonly year: number;
	readonly title: string;
	readonly journal?: string;
	readonly doi?: string;
	readonly url?: string;
}

/**
 * A work of the notebook's references, an item of its list: as Open as Notebook writes it (`Authors (Year). Title.
 * *Journal*. link`), or else its year, its DOI or link, and the rest as its title. Without a year it is left out.
 */
export function reference(item: string): IPanelReference | undefined {
	const text = item.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '').trim();
	const link = /https?:\/\/\S+/.exec(text)?.[0].replace(/[.,;]$/, '');
	const doi = /\b10\.\d{4,9}\/[^\s"<>]+/.exec(text)?.[0].replace(/[.,;]$/, '');
	const written = /^(?<authors>.+?) \((?<year>\d{4})\)\. (?<title>.+?)\.(?: \*(?<journal>[^*]+)\*\.)?(?: https?:\/\/\S+)?$/.exec(text);
	if (written?.groups) {
		return { authors: written.groups.authors, year: Number(written.groups.year), title: written.groups.title, ...(written.groups.journal ? { journal: written.groups.journal } : {}), ...(doi ? { doi } : link ? { url: link } : {}) };
	}
	const year = /\b(?:1[5-9]|20)\d{2}\b/.exec(text)?.[0];
	if (!year) {
		return undefined;
	}
	const title = plainText(text.replace(/https?:\/\/\S+/g, '').replace(/\bdoi:\s*\S+/gi, '')).replace(/[\s.,;]+$/, '');
	return { authors: '', year: Number(year), title, ...(doi ? { doi } : link ? { url: link } : {}) };
}

// ── The TOML ────────────────────────────────────────────────────────────────────────────────

/** A string value of the TOML: on its line in double quotes, or over several lines between `'''` when it has lines or backslashes. */
function tomlString(key: string, value: string): string[] {
	if (!/[\n\\]/.test(value)) {
		return [`${key} = "${value.replace(/"/g, '\\"')}"`];
	}
	const quote = value.split('\n').some(line => line.trimEnd() === `'''`) ? '"""' : `'''`;
	return [`${key} = ${quote}`, value, quote];
}

function tomlNumber(key: string, value: number): string[] {
	return Number.isFinite(value) ? [`${key} = ${Number.isInteger(value) ? String(value) : String(value).replace(/^(-?)\./, '$10.')}`] : [];
}

function inputToml(input: IPanelInput, table: string): string[] {
	return [
		'',
		`[[${table}]]`,
		...tomlString('id', input.id),
		...tomlString('label', input.label),
		...(input.kind ? tomlString('kind', input.kind) : []),
		...(input.min !== undefined ? tomlNumber('min', input.min) : []),
		...(input.max !== undefined ? tomlNumber('max', input.max) : []),
		...(input.increment !== undefined ? tomlNumber('increment', input.increment) : []),
		...(input.playInterval !== undefined ? tomlNumber('playInterval', input.playInterval) : []),
		...(input.playRepeat ? ['playRepeat = true'] : []),
		...(input.default !== undefined ? tomlString('default', input.default) : []),
		...(input.fileTypes ? [`fileTypes = [${input.fileTypes.map(type => `"${type}"`).join(', ')}]`] : []),
		...(input.options ?? []).flatMap(option => ['', `[[${table}.options]]`, ...tomlString('value', option.value), ...tomlString('label', option.label)]),
	];
}

/** A step made: its title and part, its text, code and inputs, and its sub-steps. */
interface IPanelStep {
	readonly title: string;
	readonly part?: string;
	readonly intro: string;
	readonly code: string;
	/** The language of its code, when it is not Julia. */
	readonly language?: string;
	/** The place of its code in the order in which the panel's runs, when that is not the order of the page. */
	readonly runOrder?: number;
	/** Live is on in its code box when the panel opens. */
	readonly live?: boolean;
	readonly inputs: readonly IPanelInput[];
	readonly substeps: readonly IPanelStep[];
}

function stepToml(step: IPanelStep, table: string): string[] {
	return [
		'',
		`[[${table}]]`,
		...tomlString('title', step.title),
		...(step.part ? tomlString('part', step.part) : []),
		...(step.intro ? tomlString('intro', step.intro) : []),
		...(step.code && step.language ? tomlString('language', step.language) : []),
		...(step.code && step.runOrder ? [`runOrder = ${step.runOrder}`] : []),
		...(step.code && step.live ? ['live = true'] : []),
		...(step.code ? tomlString('code', step.code) : []),
		...step.inputs.flatMap(input => inputToml(input, `${table}.inputs`)),
		...step.substeps.flatMap(substep => stepToml(substep, `${table}.substeps`)),
	];
}

/** A package of Powered by; `program`, one that is no Julia package, and is not installed. */
export interface IPoweredBy {
	readonly name: string;
	readonly github: string;
	readonly program?: boolean;
}

/** DuckDB, in the Powered by of a panel with SQL: the program its queries run in. */
export function poweredByDuckDB(blocks: readonly NotebookBlock[]): IPoweredBy[] {
	return blocks.some(block => block.kind === 'code' && block.language === 'sql') ? [{ name: 'DuckDB', github: 'https://github.com/duckdb/duckdb', program: true }] : [];
}

/** What the panel's notes say of the clocks without a last tick. */
export function clockNotes(ids: InputIds): string[] {
	return ids.endlessClocks.map(name => localize('notebookPanel.endlessClock', "{0}, a clock without an end in the notebook, is a slider that Play moves from 1 to {1}: `max` in the panel's TOML changes the last.", `\`${name}\``, ENDLESS_CLOCK_TICKS));
}

/** What the panel's notes say of its code: the cells left out, `unwritable` of them, and the queries that only a notebook of Julia runs. */
export function codeNotes(blocks: readonly NotebookBlock[], unwritable: number): string[] {
	const notes: string[] = [];
	if (unwritable) {
		notes.push(unwritable === 1
			? localize('notebookPanel.unwritable', "A cell is left out: it has a line of three single quotes and a line of three double quotes, which a TOML text cannot hold both.")
			: localize('notebookPanel.unwritableMany', "{0} cells are left out: each has a line of three single quotes and a line of three double quotes, which a TOML text cannot hold both.", unwritable));
	}
	const names = [...new Set(blocks.flatMap(block => block.kind === 'code' && block.language === 'sql' ? sqlAssignedName(block.code) ?? [] : []))].map(name => `\`${name} :=\``);
	if (names.length) {
		notes.push(names.length === 1
			? localize('notebookPanel.sqlName', "The query that starts with {0} gives its result to Julia, which only an SQL cell of a Julia notebook does: in the DuckDB REPL, write CREATE TABLE ... AS in its place.", names[0])
			: localize('notebookPanel.sqlNames', "The queries that start with {0} and {1} give their results to Julia, which only an SQL cell of a Julia notebook does: in the DuckDB REPL, write CREATE TABLE ... AS in their place.", names.slice(0, -1).join(', '), names[names.length - 1]));
	}
	return notes;
}

/** The id of a panel from its title: its letters and digits, in lower case, as the panels of Pollis have them. */
export function panelId(title: string): string {
	const id = title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 40);
	return /^[a-z]/.test(id) ? id : `notebook${id}`;
}

/** What a template of the user's changes in the panel it makes of a notebook. */
export interface ITemplateChanges {
	/** The name of the template, which the TOML's first line says. */
	readonly name: string;
	/**
	 * What the headings of the first, second and third level below the title become: `section`, `group` and `card` in
	 * Wild; `part`, `step` and `substep` in Time Arrow; `text`, a heading in the text, in both, as deeper ones always are.
	 */
	readonly headings: readonly string[];
	/** Time Arrow: a flowchart of the steps above them. */
	readonly flowchart?: boolean;
	readonly layout?: IPanelLayout;
}

/**
 * The Time Arrow panel of a notebook named `fileName`. Its first heading is the panel's title, and the text under
 * it the panel's introduction. Of the headings after it, those of the title's level are parts, those of the next level
 * steps, and those of the level after that sub-steps; deeper headings stay in the text. When the notebook has no heading
 * but its title, its headings of the title's level are steps, or else each code cell, titled by Colab's `#@title` or its
 * first comment. A heading References ends the steps: the works listed under it are the panel's references. A Pluto
 * notebook, read by plutoNotebook.ts, gives `from` the packages of its environment, the labels of its widgets and what
 * was left out of it; `from.registry` gives the links of the packages that the General registry has. A template of the
 * user's gives its `changes`: what each level of headings becomes, the flowchart, and the layout of the page.
 */
export function notebookToPanel(notebook: IJupyterNotebook, fileName: string, from: { readonly packages?: readonly string[]; readonly labels?: ReadonlyMap<string, string>; readonly notes?: readonly string[]; readonly registry?: ReadonlyMap<string, string> } = {}, changes?: ITemplateChanges): INotebookPanel {
	const notes: string[] = [...from.notes ?? []];
	const dropped = { count: 0 };
	const blocks = notebookBlocks(notebook, dropped);

	// The levels of the headings: the title's, the steps', the sub-steps'
	const headings = blocks.filter((block): block is Extract<NotebookBlock, { kind: 'heading' }> => block.kind === 'heading');
	const titleHeading = headings[0];
	const title = titleHeading?.text || fileName.replace(/\.(?:ipynb|jl|qmd|rmd)$/i, '');
	const titleLevel = titleHeading?.level ?? 0;
	const deeper = [...new Set(headings.slice(1).filter(heading => !REFERENCES_HEADING.test(heading.text)).map(heading => heading.level).filter(level => level > titleLevel))].sort((a, b) => a - b);
	const partLevel = deeper.length ? titleLevel : undefined;
	const roles = deeper.map((_, index) => (changes?.headings ?? ['step', 'substep'])[index] ?? 'text');
	// Of a notebook with fewer levels than a template with parts foresees, the last level is that of the steps
	if (roles.length && !roles.includes('step')) {
		roles[roles.lastIndexOf('part')] = 'step';
	}
	const stepLevel = deeper.length ? deeper[roles.indexOf('step')] : headings.length > 1 ? titleLevel : undefined;
	/** What a heading of `level` after the title becomes. */
	const roleOf = (level: number) => partLevel !== undefined && level <= partLevel ? 'part' : deeper.length ? roles[deeper.indexOf(level)] ?? 'text' : level === stepLevel ? 'step' : 'text';
	// Without headings for its steps, Colab's titled cells are the steps, or else every code cell; the text above a cell
	// is then the text of its step
	const cellSteps = stepLevel === undefined;
	const titledCells = blocks.some(block => block.kind === 'code' && block.title);
	const titleIndex = titleHeading ? blocks.indexOf(titleHeading) : -1;

	const introTexts: string[] = [];
	const steps: IGatheredStep[] = [];
	const referenceItems: string[] = [];
	let step: IGatheredStep | undefined;
	let substep: IGatheredStep | undefined;
	let part: string | undefined;
	// Text after a part's heading, before its first step: the start of that step's text
	let waiting: string[] = [];
	let inReferences = false;
	let unwritable = 0;
	const current = () => substep ?? step;
	// Where text goes: its step's, or, before the first step, the panel's introduction; between a part's heading and its
	// first step, and above a cell that is a step, the next step's
	const textGoesTo = () => cellSteps ? (steps.length ? waiting : introTexts) : current()?.texts ?? (steps.length || part ? waiting : introTexts);
	const startStep = (text: string, made = false) => {
		step = newStep(text, made);
		if (part) {
			step.part = part;
			part = undefined;
		}
		step.texts.push(...waiting);
		waiting = [];
		substep = undefined;
		steps.push(step);
	};

	// A part that ends with no step under it is a step itself when it has text, as when it has code; else its heading
	// starts the text of the next step
	const endPart = () => {
		if (part && waiting.length) {
			startStep(part);
		} else if (part) {
			waiting.push(part);
			part = undefined;
		}
	};

	const runs = runsOfCode(blocks, block => cellSteps || (block.kind === 'heading' && !REFERENCES_HEADING.test(block.text) && (roleOf(block.level) !== 'text' || (!deeper.length && stepLevel !== undefined && block.level <= stepLevel))));
	const boxOfRun = new Map<number, IGatheredStep>();
	blocks.forEach((block, index) => {
		if (block.kind === 'heading') {
			if (index === titleIndex) {
				return;
			}
			if (REFERENCES_HEADING.test(block.text)) {
				inReferences = true;
				return;
			}
			inReferences = false;
			const role = roleOf(block.level);
			if (role === 'part') {
				endPart();
				part = block.text;
				step = undefined;
				substep = undefined;
			} else if (role === 'step' || (role === 'substep' && !step)) {
				startStep(block.text);
			} else if (role === 'substep') {
				substep = newStep(block.text);
				step!.substeps.push(substep);
			} else {
				textGoesTo().push(block.text);
			}
			return;
		}
		if (inReferences) {
			if (block.kind === 'text') {
				referenceItems.push(...block.text.split('\n').filter(line => /^\s*(?:[-*+]|\d+[.)])\s+/.test(line)));
			}
			return;
		}
		if (block.kind === 'text') {
			textGoesTo().push(stepText(block.text));
			return;
		}
		if (cellSteps) {
			if (block.title || !step || !titledCells) {
				startStep(block.title ?? firstComment(block.code, block.language) ?? localize('notebookPanel.step', "Step {0}", steps.length + 1));
			}
		} else if (!step) {
			// Code before the first step, or between a part's heading and its first step
			startStep(part ?? localize('notebookPanel.setUp', "Set Up"), !part);
		}
		if (block.markdown) {
			current()!.texts.push(stepText(block.markdown));
		}
		const code = block.title && !cellSteps ? `# ${block.title}\n${block.code}` : block.code;
		if (code && !isTomlText(code)) {
			unwritable++;
		} else if (code) {
			// A step's code is in one language and one text of the TOML: a cell that cannot join it opens a sub-step
			const joins = (holder: IGatheredStep) => !holder.codes.length || (holder.language === block.language && isTomlText([...holder.codes, code].join('\n\n')));
			const run = block.runOrder ? runs.get(block.runOrder) : undefined;
			const box = run !== undefined ? boxOfRun.get(run) : undefined;
			if (box && joins(box)) {
				// Its text and code go on in the box of the cells it runs with
				substep = box === step ? undefined : box;
			} else if (!joins(current()!) || (run !== undefined && current()!.codes.length)) {
				substep = newStep(firstComment(code, block.language) ?? codeTitle(code, block.language));
				step!.substeps.push(substep);
			}
			current()!.codes.push(code);
			if (block.runOrder && run !== undefined) {
				current()!.runOrders.push(block.runOrder);
				boxOfRun.set(run, current()!);
			}
			current()!.language = block.language;
		}
	});
	endPart();
	// Text after the last step's code ends the last step
	if (waiting.length) {
		(steps.length ? steps[steps.length - 1].texts : introTexts).push(...waiting);
	}

	// The boxes in the order in which they run, when that is not the order of the page
	const boxes = steps.flatMap(gathered => [gathered, ...gathered.substeps]).filter(gathered => gathered.runOrders.length);
	const running = [...boxes].sort((a, b) => Math.min(...a.runOrders) - Math.min(...b.runOrders));
	const runPlace = new Map(running.some((box, index) => box !== boxes[index]) ? running.map((box, index) => [box, index + 1]) : []);

	// The code of each step read for its inputs and packages
	const ids = new InputIds();
	const packages = new Packages();
	// The packages of a Pluto notebook's own environment, before those its code loads
	from.packages?.forEach(name => packages.add(name));
	const unbound: string[] = [];
	const triggers: string[] = [];
	const widgets = blocks.some(block => block.kind === 'code' && WIDGET.test(block.code));
	const made = (gathered: IGatheredStep): IPanelStep => {
		const inputs: IPanelInput[] = [];
		const language = gathered.language ?? 'julia';
		// The cells of one box in the order in which they run
		const written = gathered.runOrders.length === gathered.codes.length ? [...gathered.codes.keys()].sort((a, b) => gathered.runOrders[a] - gathered.runOrders[b]).map(index => gathered.codes[index]) : gathered.codes;
		// The queries of several cells in one box, each ended
		const codes = language === 'sql' && written.length > 1 ? written.map(code => runnableSql(code) ?? code) : written;
		const joined = (language === 'julia' && widgets ? codes.map((cell, index) => index < codes.length - 1 ? displayedCell(cell) : cell) : codes).join('\n\n');
		const code = language === 'julia' ? panelCode(joined, ids, packages, from.labels ?? new Map(), inputs, unbound, triggers) : joined;
		return {
			title: gathered.title,
			...(gathered.part ? { part: gathered.part } : {}),
			intro: gathered.texts.join('\n\n').replace(/\n{3,}/g, '\n\n').trim(),
			code,
			...(language !== 'julia' ? { language } : {}),
			...(runPlace.has(gathered) ? { runOrder: runPlace.get(gathered) } : {}),
			inputs,
			substeps: gathered.substeps.map(made),
		};
	};
	const madeSteps = steps.map(made);
	// The code that an input changes shows its result under it
	const flat = madeSteps.flatMap(panelStep => [panelStep, ...panelStep.substeps]);
	const live = new Set(liveCode(flat).flatMap((isLive, index) => isLive ? [flat[index]] : []));
	const withLive = (panelStep: IPanelStep): IPanelStep => ({ ...panelStep, ...(live.has(panelStep) ? { live: true } : {}), substeps: panelStep.substeps.map(withLive) });
	const panelSteps = madeSteps.map(withLive).filter((panelStep, index) => !steps[index].made || panelStep.code || panelStep.intro || panelStep.inputs.length || panelStep.substeps.length);
	if (unbound.length) {
		const names = [...new Set(unbound)].map(name => `\`${name}\``);
		notes.push(names.length === 1
			? localize('notebookPanel.bindLeft', "The widget bound to {0} is left as code: the panel has no input of its kind. Replace it with a value.", names[0])
			: localize('notebookPanel.bindsLeft', "The widgets bound to {0} and {1} are left as code: the panel has no inputs of their kinds. Replace them with values.", names.slice(0, -1).join(', '), names[names.length - 1]));
	}
	if (triggers.length) {
		const names = [...new Set(triggers)].map(name => `\`${name}\``);
		notes.push(names.length === 1
			? localize('notebookPanel.trigger', "{0}, a button in the notebook, is given its first value: in the panel, Run runs the step again.", names[0])
			: localize('notebookPanel.triggers', "{0} and {1}, buttons in the notebook, are given their first values: in the panel, Run runs the step again.", names.slice(0, -1).join(', '), names[names.length - 1]));
	}
	notes.push(...clockNotes(ids), ...codeNotes(blocks, unwritable));
	const references = referenceItems.map(reference).filter((work): work is IPanelReference => !!work);
	if (references.length < referenceItems.length) {
		const left = referenceItems.length - references.length;
		notes.push(left === 1
			? localize('notebookPanel.referenceLeft', "One of the references has no year, and is left out.")
			: localize('notebookPanel.referencesLeft', "{0} of the references have no year, and are left out.", left));
	}
	if (dropped.count) {
		notes.push(dropped.count === 1
			? localize('notebookPanel.magic', "A line of an IPython magic or a shell command (% or !) is left out.")
			: localize('notebookPanel.magics', "{0} lines of IPython magics or shell commands (% or !) are left out.", dropped.count));
	}
	if (!panelSteps.length) {
		notes.push(localize('notebookPanel.noSteps', "The notebook has no code and no headings after its title: the panel has no steps."));
	}

	const id = panelId(title);
	const intro = introTexts.join('\n\n').trim();
	const powered: readonly IPoweredBy[] = [...packages.powered(from.registry), ...poweredByDuckDB(blocks)];
	const toml = [
		changes ? `# The panel of the notebook ${fileName}, made by Import a Notebook as a Panel in the template ${changes.name}.` : `# The panel of the notebook ${fileName}, made by Import a Notebook as a Panel.`,
		...notes.map(note => `# ${note}`),
		'',
		'[meta]',
		...tomlString('title', title),
		...tomlString('viewType', `pollis.${id}`),
		'style = "timeArrow"',
		...(intro ? tomlString('intro', intro) : []),
		...(changes?.flowchart ? ['flowchart = true'] : []),
		...(changes?.layout ? ['', panelTomlText({ layout: changes.layout as unknown as TomlValue }).trimEnd()] : []),
		...(packages.names.length ? ['', '[requires]', `packages = [${packages.names.map(name => `"${name}"`).join(', ')}]`] : []),
		...powered.flatMap(pkg => ['', '[[packages]]', ...tomlString('name', pkg.name), ...tomlString('github', pkg.github), ...(pkg.program ? ['program = true'] : [])]),
		...panelSteps.flatMap(panelStep => stepToml(panelStep, 'steps')),
		...references.flatMap(work => [
			'',
			'[[references]]',
			...tomlString('title', work.title),
			...tomlString('authors', work.authors),
			`year = ${work.year}`,
			...(work.journal ? tomlString('journal', work.journal) : []),
			...(work.doi ? tomlString('doi', work.doi) : []),
			...(work.url ? tomlString('url', work.url) : []),
			'openAccess = false',
		]),
		'',
	].join('\n');
	return { id, title, toml, notes, unlinked: packages.unlinked(from.registry) };
}
