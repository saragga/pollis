/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Import a Notebook as a Panel: a Jupyter notebook (.ipynb, as Jupyter, Google Colab and VS Code save it) made into the
// TOML of a Time Arrow panel. Its headings give the panel's title, parts, steps and sub-steps; the Markdown under a
// heading is the text of its step, and the code cells under it its code. A widget bound with Pluto's `@bind`, or a form
// field of Google Colab (`#@param`), becomes an input of its step, and the line that made it a line of code with the
// input's value. The panel loads the packages the notebook loads.

import { localize } from '../../../../../nls.js';

/** A cell of a Jupyter notebook, as nbformat 4 writes it, and the label Open as Notebook gives it in its metadata (`pollis`). */
export interface IJupyterCell {
	readonly cell_type?: string;
	readonly source?: string | readonly string[];
	readonly metadata?: { readonly pollis?: unknown };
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

/**
 * The languages whose notebooks become panels. Only Julia for now; the rest of the import reads cells, headings and
 * Colab's form fields as any language writes them, so that another language needs only its own way of loading packages.
 */
const PANEL_LANGUAGES: readonly string[] = ['julia'];

/** The language of a notebook's kernel, as `julia` or `python`, without its version; undefined when the notebook does not say. */
export function notebookLanguage(notebook: IJupyterNotebook): string | undefined {
	const named = notebook.metadata?.language_info?.name || notebook.metadata?.kernelspec?.language || notebook.metadata?.kernelspec?.name;
	return named ? named.toLowerCase().replace(/[-_\s]?\d.*$/, '') : undefined;
}

/** Whether panels are made from notebooks in `language`; a notebook that does not name its language is taken as Julia. */
export function isPanelLanguage(language: string | undefined): boolean {
	return !language || PANEL_LANGUAGES.includes(language);
}

// ── The notebook as a sequence of headings, texts and code ──────────────────────────────────

export type NotebookBlock =
	| { readonly kind: 'heading'; readonly level: number; readonly text: string }
	| { readonly kind: 'text'; readonly text: string }
	| { readonly kind: 'code'; readonly code: string; readonly title?: string; readonly markdown?: string };

export function cellSource(cell: IJupyterCell): string {
	return (Array.isArray(cell.source) ? cell.source.join('') : typeof cell.source === 'string' ? cell.source : '').replace(/\r\n/g, '\n');
}

/** A Markdown cell as its headings and the texts between them; a `#` inside a fenced block of code is not a heading. */
export function markdownBlocks(source: string): NotebookBlock[] {
	const blocks: NotebookBlock[] = [];
	let text: string[] = [];
	let fenced = false;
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
		const heading = fenced ? null : /^(?<hashes>#{1,6})\s+(?<text>.+?)\s*#*\s*$/.exec(line);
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
 * A code cell: its code, its title from Colab's `#@title`, and the text of its `#@markdown` lines, the text of its step;
 * the lines of IPython's magics (`%`) and shell commands (`!ls`, `!pip install`) are left out, and counted in `dropped`.
 */
export function codeBlocks(source: string, dropped: { count: number }): NotebookBlock[] {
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
	return joined || title || text ? [{ kind: 'code', code: joined, ...(title ? { title } : {}), ...(text ? { markdown: text } : {}) }] : [];
}

/**
 * Markdown as the plain text of a panel: paragraphs between blank lines, each item of a list a paragraph of its own;
 * names in backticks kept, which the panel shows in yellow; images and HTML tags left out, a link's text kept.
 */
export function plainText(markdown: string): string {
	return markdown
		.replace(/!\[[^\]]*\]\([^)]*\)/g, '')
		.replace(/\[(?<text>[^\]]+)\]\([^)]*\)/g, '$<text>')
		.replace(/<br\s*\/?>/gi, '\n')
		.replace(/<\/?[A-Za-z][^>]*>/g, '')
		.replace(/\*\*(?<text>[^*]+)\*\*/g, '$<text>')
		.replace(/__(?<text>[^_]+)__/g, '$<text>')
		.replace(/(?<![*\w])\*(?<text>[^*\s][^*]*?)\*(?![*\w])/g, '$<text>')
		.replace(/^\s*(```|~~~).*$/gm, '')
		.replace(/^\s*[-*+]\s+/gm, '\n\u2022 ')
		.replace(/^\s*(?<number>\d+[.)])\s+/gm, '\n$<number> ')
		.replace(/^>\s?/gm, '')
		.replace(/\n{3,}/g, '\n\n')
		.trim();
}

// ── Steps ───────────────────────────────────────────────────────────────────────────────────

/** A step or sub-step as the import gathers it, before its code is read for inputs and packages. */
interface IGatheredStep {
	title: string;
	part?: string;
	readonly texts: string[];
	readonly codes: string[];
	readonly substeps: IGatheredStep[];
	/** Made by the import for code before the first heading of a step: left out when it ends up empty. */
	readonly made?: boolean;
}

/** A step with the title of its heading, without the number Open as Notebook writes before it (`Step 2.1: `), which the panel gives. */
function newStep(title: string, made = false): IGatheredStep {
	return { title: title.replace(/^Step\s+\d+(?:\.\d+)*\s*[:.\u2013-]\s*/i, '') || title, texts: [], codes: [], substeps: [], ...(made ? { made } : {}) };
}

/** A heading that names the references of the notebook, which become those of the panel rather than a step. */
export const REFERENCES_HEADING = /^(references|bibliography|works cited|literature)$/i;

/** The first comment of code, as `# Load the data`, which names a step that has no heading. */
function firstComment(code: string): string | undefined {
	const comment = /^\s*#+\s*(?<text>[^@\s].*?)\s*$/m.exec(code);
	return comment?.groups?.text;
}

// ── Inputs ──────────────────────────────────────────────────────────────────────────────────

/** An input of a step, as the panel's TOML writes it. */
export interface IPanelInput {
	readonly id: string;
	readonly label: string;
	readonly kind?: 'select' | 'radio' | 'checkbox' | 'slider' | 'number' | 'textarea' | 'multiple' | 'date' | 'time' | 'color';
	readonly default?: string;
	/** Of a file input: the extensions of the files it takes, `*` for any. */
	readonly fileTypes?: readonly string[];
	readonly min?: number;
	readonly max?: number;
	readonly increment?: number;
	readonly options?: readonly { readonly value: string; readonly label: string }[];
}

/** The parts of `text` between its commas, those inside brackets and strings kept together. */
function splitTopLevel(text: string, separator = ','): string[] {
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
		} else if (character === separator && depth === 0) {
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
	for (const argument of splitTopLevel(text.replace(/;/, ','))) {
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

/** The ids of the inputs of the panel, each unique; `model` is the panel's own placeholder, so no input has it. */
export class InputIds {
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

/**
 * `@bind name Widget(...)`, with PlutoUI's widgets: Slider, NumberField and Scrubbable of a range or a vector, a value
 * or a list of choices; TextField of one line or several, and PasswordField; Select, Radio, MultiSelect and
 * MultiCheckBox; CheckBox; DateField, DatePicker, TimeField and TimePicker; ColorStringPicker and ColorPicker;
 * FilePicker; and the widget inside `confirm`. Button, LabelButton, CounterButton and Clock, which only make their cell
 * run again, as Run does in a panel, give their first value. Another widget is left as code, undefined.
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
	// The widgets that make their cell run again: their first value, the label of a button, a count of 0 or a tick of 1
	if (widget === 'Button' || widget === 'LabelButton') {
		return { lines: [`${indent}${name} = ${first ? first : '"Click"'}`] };
	}
	if (widget === 'CounterButton') {
		return { lines: [`${indent}${name} = 0`] };
	}
	if (widget === 'Clock') {
		return { lines: [`${indent}${name} = 1`] };
	}
	if (widget === 'Scrubbable') {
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
		return { input: { id, label, kind: 'multiple', options: choices.options.map(option => ({ value: julia(option.value), label: option.label })), default: ticked.join(', ') }, lines: valueLines(indent, name, id, 'list') };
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
 * `allow-input` is true), or, with nothing after it, a value taken as it is written.
 */
function paramInput(indent: string, name: string, value: string, spec: string, ids: InputIds): IReadInput {
	const label = inputLabel(name);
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
const WIDGET_PACKAGES = new Set(['PlutoUI']);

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

/**
 * The code of a step as the panel runs it: lines that install packages left out, the widget packages taken out of
 * `using` lines, and each `@bind` and `#@param` line made into the line that reads its input. The step's inputs are
 * added to `inputs`, the variables of widgets left as code to `unbound`, and those of buttons and clocks, given their
 * first value, to `triggers`.
 */
export function panelCode(code: string, ids: InputIds, packages: Packages, labels: ReadonlyMap<string, string>, inputs: IPanelInput[], unbound: string[], triggers: string[]): string {
	const lines: string[] = [];
	for (const line of code.split('\n')) {
		if (installLine(line, packages)) {
			continue;
		}
		const bind = /^(?<indent>\s*)@bind\s+(?<name>[A-Za-z_]\w*)\s+(?:PlutoUI\.)?(?<widget>[A-Za-z]\w*)\((?<args>.*)\)\s*;?\s*(?:#.*)?$/.exec(line);
		if (bind?.groups) {
			const read = bindInput(bind.groups.indent, bind.groups.name, bind.groups.widget, bind.groups.args, ids);
			if (read) {
				if (read.input) {
					const label = labels.get(bind.groups.name);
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
		...(step.code ? tomlString('code', step.code) : []),
		...step.inputs.flatMap(input => inputToml(input, `${table}.inputs`)),
		...step.substeps.flatMap(substep => stepToml(substep, `${table}.substeps`)),
	];
}

/** The id of a panel from its title: its letters and digits, in lower case, as the panels of Pollis have them. */
export function panelId(title: string): string {
	const id = title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 40);
	return /^[a-z]/.test(id) ? id : `notebook${id}`;
}

/**
 * The Time Arrow panel of a Julia notebook named `fileName`. Its first heading is the panel's title, and the text under
 * it the panel's introduction. Of the headings after it, those of the title's level are parts, those of the next level
 * steps, and those of the level after that sub-steps; deeper headings stay in the text. When the notebook has no heading
 * but its title, its headings of the title's level are steps, or else each code cell, titled by Colab's `#@title` or its
 * first comment. A heading References ends the steps: the works listed under it are the panel's references. A Pluto
 * notebook, read by plutoNotebook.ts, gives `from` the packages of its environment, the labels of its widgets and what
 * was left out of it; `from.registry` gives the links of the packages that the General registry has.
 */
export function notebookToPanel(notebook: IJupyterNotebook, fileName: string, from: { readonly packages?: readonly string[]; readonly labels?: ReadonlyMap<string, string>; readonly notes?: readonly string[]; readonly registry?: ReadonlyMap<string, string> } = {}): INotebookPanel {
	const notes: string[] = [...from.notes ?? []];
	const dropped = { count: 0 };
	const blocks = (notebook.cells ?? []).flatMap((cell): NotebookBlock[] =>
		cell.cell_type === 'markdown' ? markdownBlocks(cellSource(cell))
			: cell.cell_type === 'code' ? codeBlocks(cellSource(cell), dropped)
				: []);

	// The levels of the headings: the title's, the steps', the sub-steps'
	const headings = blocks.filter((block): block is Extract<NotebookBlock, { kind: 'heading' }> => block.kind === 'heading');
	const titleHeading = headings[0];
	const title = titleHeading?.text || fileName.replace(/\.(?:ipynb|jl|qmd)$/i, '');
	const titleLevel = titleHeading?.level ?? 0;
	const deeper = [...new Set(headings.slice(1).filter(heading => !REFERENCES_HEADING.test(heading.text)).map(heading => heading.level).filter(level => level > titleLevel))].sort((a, b) => a - b);
	const stepLevel = deeper[0] ?? (headings.length > 1 ? titleLevel : undefined);
	const substepLevel = deeper.length ? deeper[1] : undefined;
	const partLevel = deeper.length ? titleLevel : undefined;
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
			if (partLevel !== undefined && block.level <= partLevel) {
				part = block.text;
				step = undefined;
				substep = undefined;
			} else if (block.level === stepLevel || (block.level === substepLevel && !step)) {
				startStep(block.text);
			} else if (block.level === substepLevel) {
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
			textGoesTo().push(plainText(block.text));
			return;
		}
		if (cellSteps) {
			if (block.title || !step || !titledCells) {
				startStep(block.title ?? firstComment(block.code) ?? localize('notebookPanel.step', "Step {0}", steps.length + 1));
			}
		} else if (!step) {
			// Code before the first step, or between a part's heading and its first step
			startStep(part ?? localize('notebookPanel.setUp', "Set Up"), !part);
		}
		if (block.markdown) {
			current()!.texts.push(plainText(block.markdown));
		}
		const code = block.title && !cellSteps ? `# ${block.title}\n${block.code}` : block.code;
		if (code) {
			current()!.codes.push(code);
		}
	});
	// Text after the last step's code, or after a part's heading with no step under it, ends the last step
	if (waiting.length) {
		(steps.length ? steps[steps.length - 1].texts : introTexts).push(...waiting);
	}

	// The code of each step read for its inputs and packages
	const ids = new InputIds();
	const packages = new Packages();
	// The packages of a Pluto notebook's own environment, before those its code loads
	from.packages?.forEach(name => packages.add(name));
	const unbound: string[] = [];
	const triggers: string[] = [];
	const made = (gathered: IGatheredStep): IPanelStep => {
		const inputs: IPanelInput[] = [];
		const code = panelCode(gathered.codes.join('\n\n'), ids, packages, from.labels ?? new Map(), inputs, unbound, triggers);
		return {
			title: gathered.title,
			...(gathered.part ? { part: gathered.part } : {}),
			intro: gathered.texts.join('\n\n').replace(/\n{3,}/g, '\n\n').trim(),
			code,
			inputs,
			substeps: gathered.substeps.map(made),
		};
	};
	const panelSteps = steps.map(made).filter((panelStep, index) => !steps[index].made || panelStep.code || panelStep.intro || panelStep.inputs.length);
	if (unbound.length) {
		const names = [...new Set(unbound)].map(name => `\`${name}\``);
		notes.push(names.length === 1
			? localize('notebookPanel.bindLeft', "The widget bound to {0} is left as code: the panel has no input of its kind. Replace it with a value.", names[0])
			: localize('notebookPanel.bindsLeft', "The widgets bound to {0} and {1} are left as code: the panel has no inputs of their kinds. Replace them with values.", names.slice(0, -1).join(', '), names[names.length - 1]));
	}
	if (triggers.length) {
		const names = [...new Set(triggers)].map(name => `\`${name}\``);
		notes.push(names.length === 1
			? localize('notebookPanel.trigger', "{0}, a button or a clock in the notebook, is given its first value: in the panel, Run runs the step again.", names[0])
			: localize('notebookPanel.triggers', "{0} and {1}, buttons or clocks in the notebook, are given their first values: in the panel, Run runs the step again.", names.slice(0, -1).join(', '), names[names.length - 1]));
	}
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
	const powered = packages.powered(from.registry);
	const toml = [
		`# The panel of the notebook ${fileName}, made by Import a Notebook as a Panel.`,
		...notes.map(note => `# ${note}`),
		'',
		'[meta]',
		...tomlString('title', title),
		...tomlString('viewType', `pollis.${id}`),
		'style = "timeArrow"',
		...(intro ? tomlString('intro', intro) : []),
		...(packages.names.length ? ['', '[requires]', `packages = [${packages.names.map(name => `"${name}"`).join(', ')}]`] : []),
		...powered.flatMap(pkg => ['', '[[packages]]', ...tomlString('name', pkg.name), ...tomlString('github', pkg.github)]),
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
