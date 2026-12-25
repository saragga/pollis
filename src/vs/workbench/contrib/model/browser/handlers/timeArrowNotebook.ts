/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Open as Notebook of a Time Arrow panel: the steps and sub-steps the page shows, in its order, each as a Markdown cell
// with its number, title and text, followed by a cell of its code as its box shows it, with the inputs chosen and the
// user's own version where there is one; the panel's title and introduction first, its references last.

import { stringHash } from '../../../../../base/common/hash.js';
import { escapeRegExpCharacters } from '../../../../../base/common/strings.js';
import { hasKey } from '../../../../../base/common/types.js';
import { localize } from '../../../../../nls.js';
import { foldTitle } from '../common/foldOuts.js';
import { IModelInput, IModelStep, IScaffoldPanelData } from '../common/model.types.js';
import { inRunOrder } from '../common/runOrder.js';
import { panelSteps } from '../common/tomlPanelData.js';
import { substepNumbers } from '../webviews/stepsFlowchart.js';

/**
 * How Jupyter's slideshows (RISE, and nbconvert's reveal.js slides) show a cell: from a new slide, from a new slide
 * below the one before (a subslide), on the slide of the cell before (`-`), or not at all (skip).
 */
type JupyterSlideType = 'slide' | 'subslide' | '-' | 'skip';

/**
 * A cell of the notebook, how a slideshow of the notebook shows it, when it says, and the part of the panel it is
 * (`part`), as Open as Panel reads it: `KeyPoints`, `DecisionTable`, `ExampleCode.<tab>`, `NextSteps.<group>.<step>`...
 */
export interface INotebookCellText {
	readonly kind: 'markdown' | 'code';
	readonly source: string;
	/** The language of its code, when it is not Julia. */
	readonly language?: string;
	readonly slide?: JupyterSlideType;
	readonly part?: string;
	/** The tab under which the cell is, in a notebook of every tab of a Classical panel (Whole Panel). */
	readonly tab?: string;
	/** The place of its code in the order in which the panel's code runs, when it says one. */
	readonly runOrder?: number;
}

/**
 * The label of a cell of a notebook made by Open as Notebook, in its Jupyter metadata under `pollis`: the part of the
 * panel it is, the hash of its text as written, by which Open as Panel knows whether the user has changed it, and, in a
 * notebook of every tab (Whole Panel), the tab under which it is.
 */
export interface INotebookCellLabel {
	readonly part: string;
	readonly hash: number;
	readonly tab?: string;
}

/** The hash of a cell's text, as its label keeps it. */
export function notebookCellHash(source: string): number {
	return stringHash(source, 0);
}

/** A step or sub-step the page shows: the id of its pane, and its code as its box shows it, or null when it has none. */
export interface ITimeArrowShownStep {
	readonly pane: string;
	readonly code: string | null;
}

/** A step or sub-step by the id of its pane: its number, as the page shows it, and whether it is a sub-step. */
export interface IPaneStep {
	readonly step: IModelStep;
	readonly label: string;
	readonly substep: boolean;
}

/** The steps and sub-steps of the panel by the ids of their panes: step-1, step-2... and, of a sub-step, step-<step's id>-<its id>. */
export function paneSteps(steps: readonly IModelStep[]): Map<string, IPaneStep> {
	const panes = new Map<string, IPaneStep>();
	steps.forEach((step, index) => {
		panes.set(`step-${index + 1}`, { step, label: String(index + 1), substep: false });
		const numbers = substepNumbers(step.substeps ?? []);
		(step.substeps ?? []).forEach((substep, subIndex) => {
			panes.set(`step-${step.id}-${substep.id}`, { step: substep, label: `${index + 1}.${numbers[subIndex]}`, substep: true });
		});
	});
	return panes;
}

/** A text of the panel as a notebook shows it: Markdown is not read in the title of a fold-out box, whose names in backticks are code in HTML. */
function notebookText(text: string): string {
	return text.replace(/(?<=<summary>)[^\n]*?(?=<\/summary>)/g, title => foldTitle(title));
}

/** The text of a step as Markdown: its introduction with its citation, whether it may be skipped, its dataset, sections and buttons. */
export function stepText(step: IModelStep): string {
	const parts: string[] = [];
	const paragraphs = notebookText(step.intro).split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
	if (step.citation && paragraphs.length) {
		const cited = step.citation.url ? `[${step.citation.text}](${step.citation.url})` : step.citation.text;
		const last = paragraphs[paragraphs.length - 1];
		paragraphs[paragraphs.length - 1] = last.endsWith('</details>') ? `${last}\n\n${cited}` : last.endsWith('.') ? `${last.slice(0, -1)} ${cited}.` : `${last} ${cited}`;
	}
	parts.push(...paragraphs);
	if (step.optional) {
		parts.push(`*${step.optionalNote ?? localize('timeArrowNotebook.optional', "Optional: needed only when its work is not already done.")}*`);
	}
	if (step.dataset || step.datasetText) {
		parts.push(localize('timeArrowNotebook.dataset', "Dataset: {0}", step.datasetText || step.dataset));
	}
	for (const section of step.sections) {
		parts.push(`**${section.heading}**`);
		if (section.text) {
			parts.push(section.text);
		}
		if (section.items.length) {
			parts.push(section.items.map(item => `- ${item}`).join('\n'));
		}
	}
	if (step.buttons?.length) {
		parts.push(localize('timeArrowNotebook.buttons', "In the panel: {0}", step.buttons.map(button => `**${button.label}**`).join(', ')));
	}
	return parts.join('\n\n');
}

/** A value as a Julia string, in double quotes, its backslashes, quotes and dollar signs escaped. */
function quoted(value: string): string {
	return `"${value.replace(/[\\"$]/g, '\\$&')}"`;
}

/**
 * The Colab form field (`#@param`) of an input whose value a line gives a variable as it is (`raw`) or in quotes
 * (`string`): a slider, an integer or a number, a list of choices, a tick box, a string or a raw value; none for a text
 * area, or for an input whose value is not one line.
 */
function formField(input: IModelInput, form: 'raw' | 'string' | 'boolean'): string | undefined {
	if (form === 'boolean') {
		return input.kind === 'checkbox' ? '{type:"boolean"}' : undefined;
	}
	switch (input.kind) {
		case 'slider':
			return `{type:"slider", min:${input.min ?? 0}, max:${input.max ?? 100}, step:${input.increment ?? 1}}`;
		case 'number':
			return input.increment !== undefined && Number.isInteger(input.increment) && Number.isInteger(input.min ?? 0) ? '{type:"integer"}' : '{type:"number"}';
		case 'select':
		case 'radio':
		case 'tabs': {
			const values = (input.options ?? []).filter(option => !option.disabled).map(option => form === 'string' ? quoted(option.value) : option.value);
			return values.length ? `[${values.join(', ')}]` : undefined;
		}
		case 'date':
			return form === 'string' ? '{type:"date"}' : undefined;
		case 'matrix':
			return form === 'raw' ? '{type:"raw"}' : undefined;
		case undefined:
		case 'text':
			return form === 'string' ? '{type:"string"}' : '{type:"raw"}';
		default:
			return undefined;
	}
}

/** The comment that withFormFields writes above the line of an input's form field: its label and tooltip, at `indent`; none without a tooltip. */
function tooltipLine(input: IModelInput, indent: string): string | undefined {
	const tooltip = input.tooltip?.replace(/\s+/g, ' ').trim();
	return tooltip ? `${indent}# ${input.label ? `${input.label}: ` : ''}${tooltip}` : undefined;
}

/**
 * A line of TOML code that gives a variable an input's value, as withFormFields finds it: the input, the variable and
 * its indent, the quotes around the value, and whether it is the line of a ticked box.
 */
interface IInputLine {
	readonly id: string;
	readonly name: string;
	readonly indent: string;
	readonly open: string;
	readonly close: string;
	readonly ticked: boolean;
}

/** Whether a line of TOML code gives a variable an input's value and nothing else, after its guards: `n = {{n}}`, `name = "{{name}}"`, or the line of a ticked box, `{{?ok=yes}}ok = true`. */
function inputLine(line: string): IInputLine | undefined {
	const unguarded = line.replace(/^(?:\{\{\?[\w-]+!?=[^}]*\}\} ?)+/, '');
	const assigned = /^(?<indent>\s*)(?<name>[A-Za-z_]\w*) = (?<open>"?)\{\{(?<id>[\w-]+)\}\}(?<close>"?)\s*$/.exec(unguarded);
	if (assigned?.groups) {
		const { indent, name, open, close, id } = assigned.groups;
		return { id, name, indent, open, close, ticked: false };
	}
	const ticked = /^\{\{\?(?<id>[\w-]+)=yes\}\}(?<indent>\s*)(?<name>[A-Za-z_]\w*) = true\s*$/.exec(line);
	return ticked?.groups ? { id: ticked.groups.id, name: ticked.groups.name, indent: ticked.groups.indent, open: '', close: '', ticked: true } : undefined;
}

/**
 * The code of a cell that withFormFields wrote, as the user has changed it, made TOML code again: each line with an
 * input's form field (`#@param`) that `template` has as a line giving its variable the input's value becomes that
 * line again (both lines of a tick box), the comment of its tooltip above it left out; a form field `template`
 * has no line for loses its `#@param`. Lines of `template` the cell did not show, for other choices of the inputs,
 * are not in it.
 */
export function withoutFormFields(template: string, code: string, inputs: ReadonlyMap<string, IModelInput>): string {
	const templateLines = template.split('\n');
	const out: string[] = [];
	for (const line of code.split('\n')) {
		const field = /^(?<body>.*?) #@param\b.*$/.exec(line)?.groups?.body;
		if (field === undefined) {
			out.push(line);
			continue;
		}
		const name = /^\s*(?<name>[A-Za-z_]\w*) = /.exec(field)?.groups?.name;
		const index = name ? templateLines.findIndex(candidate => inputLine(candidate)?.name === name && inputs.has(inputLine(candidate)!.id)) : -1;
		if (index < 0) {
			out.push(field.trimEnd());
			continue;
		}
		const found = inputLine(templateLines[index])!;
		const input = inputs.get(found.id)!;
		if (out.length && out[out.length - 1] === tooltipLine(input, /^\s*/.exec(field)?.[0] ?? '')) {
			out.pop();
		}
		out.push(templateLines[index]);
		if (found.ticked) {
			// The other line of the tick box, which gives the variable false
			const other = templateLines.find(candidate => new RegExp(`^\\{\\{\\?${found.id}=no\\}\\}\\s*${found.name} = false\\s*$`).test(candidate));
			if (other !== undefined) {
				out.push(other);
			}
		}
	}
	return out.join('\n');
}

/** The parts of a line of TOML code, after its guards: its text, and the inputs whose values it has, `whole` when one is a whole string of Julia, whose backslashes, quotes and dollar signs are escaped. */
function lineParts(line: string): readonly (string | { readonly id: string; readonly whole: boolean })[] {
	const unguarded = line.replace(/^(?:\{\{\?[\w-]+!?=[^}]*\}\} ?)+/, '').trimEnd();
	const parts: (string | { readonly id: string; readonly whole: boolean })[] = [];
	let at = 0;
	for (const found of unguarded.matchAll(/\{\{(?<id>[\w-]+)\}\}/g)) {
		const [before, after] = [unguarded.slice(0, found.index), unguarded.slice(found.index + found[0].length)];
		parts.push(unguarded.slice(at, found.index), { id: found.groups!.id, whole: /(?:^|[^\w"])"$/.test(before) && /^"(?!")/.test(after) });
		at = found.index + found[0].length;
	}
	return [...parts, unguarded.slice(at)];
}

/**
 * The values of the inputs that the user changed in a cell of a notebook, `code`, when they changed nothing else in it:
 * `style = "positron"` made `style = "dark"`, where `template`, the cell's TOML code, has `style = "{{style}}"`. The
 * cell was written with `values`, and `hash` is that of its text then: the cell with the old values put back has the
 * same hash, or else more was changed, and nothing is returned. A choice takes only one of its options.
 */
export function changedInputValues(template: string, code: string, hash: number, inputs: ReadonlyMap<string, IModelInput>, values: ReadonlyMap<string, string>): ReadonlyMap<string, string> | undefined {
	const changed = new Map<string, string>();
	const escaped = (value: string, whole: boolean) => whole ? value.replace(/[\\"$]/g, '\\$&') : value;
	// The lines of the template that read inputs, each as the cell had it, and as a pattern of what it may have become
	const lines = template.split('\n').flatMap(line => {
		const ticked = inputLine(line);
		if (ticked?.ticked) {
			const value = values.get(ticked.id);
			const start = `${ticked.indent}${ticked.name} = `;
			return value === undefined ? [] : [{ ids: [{ id: ticked.id, whole: false }], ticked: true, was: `${start}${value === 'yes'}`, pattern: new RegExp(`^${escapeRegExpCharacters(start)}(true|false)$`) }];
		}
		const parts = lineParts(line);
		const ids = parts.filter(part => typeof part !== 'string');
		// Not the path of a file, which the page completes, nor a value of several lines
		if (!ids.length || ids.some(({ id }) => !inputs.has(id) || inputs.get(id)!.fileTypes || (values.get(id) ?? '\n').includes('\n')) || !parts.some(part => typeof part === 'string' && part.trim())) {
			return [];
		}
		return [{
			ids, ticked: false,
			was: parts.map(part => typeof part === 'string' ? part : escaped(values.get(part.id)!, part.whole)).join(''),
			pattern: new RegExp(`^${parts.map(part => typeof part === 'string' ? escapeRegExpCharacters(part) : '(.*?)').join('')}$`),
		}];
	});
	const before = code.split('\n').map(line => {
		const field = / #@param\b.*$/.exec(line)?.[0] ?? '';
		const body = field ? line.slice(0, -field.length) : line;
		if (lines.some(({ was }) => was === body)) {
			return line;
		}
		for (const { ids, ticked, was, pattern } of lines) {
			const found = pattern.exec(body)?.slice(1).map((value, index) => ticked ? (value === 'true' ? 'yes' : 'no') : ids[index].whole ? value.replace(/\\(?<sign>[\\"$])/g, '$<sign>') : value);
			const taken = found && ids.every(({ id }, index) => {
				const { options, kind } = inputs.get(id) ?? {};
				const known = changed.get(id) ?? found[index];
				return known === found[index] && (ticked || kind === 'multiple' || kind === 'tags' || !options?.length || options.some(option => option.value === found[index] && !option.disabled));
			});
			if (taken) {
				ids.forEach(({ id }, index) => {
					if (found[index] !== values.get(id)) {
						changed.set(id, found[index]);
					}
				});
				return was + field;
			}
		}
		return line;
	});
	return changed.size && notebookCellHash(before.join('\n')) === hash ? changed : undefined;
}

/**
 * The code of a step with the inputs' Colab form fields: each line of its TOML code that gives a variable an input's
 * value and nothing else (`n = {{n}}`, `name = "{{name}}"`, or the two lines of a tick box, `{{?ok=yes}}ok = true` and
 * `{{?ok=no}}ok = false`), after the guards that show it, is found in the code as the page shows it, with the value chosen, and the input's
 * `#@param` is written after it, so that Import a Notebook as a Panel makes the input again, and its tooltip in a
 * comment above it. A line the user has changed is left as it is.
 */
export function withFormFields(template: string, code: string, inputs: ReadonlyMap<string, IModelInput>, values: ReadonlyMap<string, string>): string {
	const lines = code.split('\n');
	const marked = new Set<number>();
	// The tooltip of each input marked, as a comment above its line
	const tooltips = new Map<number, string>();
	const mark = (expected: string, field: string | undefined, input: IModelInput) => {
		const index = lines.findIndex((line, at) => !marked.has(at) && line.trimEnd() === expected);
		if (index >= 0 && field) {
			lines[index] = `${expected} #@param ${field}`;
			marked.add(index);
			const tooltip = tooltipLine(input, /^\s*/.exec(expected)?.[0] ?? '');
			if (tooltip) {
				tooltips.set(index, tooltip);
			}
		}
	};
	for (const line of template.split('\n')) {
		// A line shown only while its guards hold (`{{?dist=MvNormal}}mu = {{mu}}`) reads its input as any other
		const found = inputLine(line);
		const input = found && inputs.get(found.id);
		const value = found && values.get(found.id);
		if (!found || !input || value === undefined || value.includes('\n')) {
			continue;
		}
		if (found.ticked) {
			mark(`${found.indent}${found.name} = ${value === 'yes'}`, formField(input, 'boolean'), input);
		} else if (found.open === found.close) {
			const form = found.open ? 'string' : 'raw';
			// In quotes, the value as the panel writes it, its backslashes, quotes and dollar signs escaped
			mark(`${found.indent}${found.name} = ${form === 'string' ? quoted(value) : value}`, formField(input, form), input);
		}
	}
	return lines.flatMap((line, index) => tooltips.has(index) ? [tooltips.get(index)!, line] : [line]).join('\n');
}

/** The panel's references as a Markdown list, under their heading, or nothing when it has none. */
export function referencesText(data: IScaffoldPanelData): string {
	const items = data.references.flatMap(reference => {
		if (hasKey(reference, { separator: true })) {
			return [];
		}
		const link = reference.doi ? `https://doi.org/${reference.doi}` : reference.url;
		const journal = reference.journal ? ` *${reference.journal}*.` : '';
		return [`- ${reference.authors} (${reference.year}). ${reference.title}.${journal}${link ? ` ${link}` : ''}`];
	});
	return items.length ? `## ${localize('timeArrowNotebook.references', "References")}\n\n${items.join('\n')}` : '';
}

/**
 * The cells of the notebook of the Time Arrow panel `title`: its introduction, `packageCheck` (the code that installs
 * the panel's packages, or empty), the steps and sub-steps `shown` in the page's order, each with its code, the
 * inputs' Colab form fields written on the lines that read their `values`, then its references. The heading of a part of the steps comes before its first step shown.
 * Each cell says how Jupyter's slideshows show it: the title, each step and the references each a slide, a sub-step a
 * slide below its step, the code of a step on the slide of its text, and the code that installs the packages not shown.
 */
export function timeArrowNotebookCells(title: string, data: IScaffoldPanelData, shown: readonly ITimeArrowShownStep[], packageCheck: string, values: ReadonlyMap<string, string> = new Map()): INotebookCellText[] {
	const steps = data.steps ?? [];
	const panes = paneSteps(steps);
	const inputs = new Map(panelSteps(data).flatMap(step => step.inputs).map(input => [input.id, input]));
	const cells: INotebookCellText[] = [{ kind: 'markdown', source: data.intro ? `# ${title}\n\n${notebookText(data.intro)}` : `# ${title}`, slide: 'slide' }];
	if (packageCheck.trim()) {
		cells.push({ kind: 'code', source: packageCheck.trim(), slide: 'skip' });
	}
	for (const { pane, code } of shown) {
		const found = panes.get(pane);
		if (!found) {
			continue;
		}
		const { step, label, substep } = found;
		// As Import a Notebook as a Panel reads them: a part at the title's level, a step one below, a sub-step two below
		const heading = `${substep ? '###' : '##'} ${localize('timeArrowNotebook.step', "Step {0}: {1}", label, step.title)}`;
		const part = !substep && step.part ? `# ${step.part}\n\n` : '';
		const text = stepText(step);
		cells.push({ kind: 'markdown', source: `${part}${heading}${text ? `\n\n${text}` : ''}`, slide: substep ? 'subslide' : 'slide' });
		if (code?.trim()) {
			const runOrder = step.runOrder ? { runOrder: step.runOrder } : {};
			cells.push(step.language
				? { kind: 'code', source: code.trimEnd(), language: step.language, slide: '-', ...runOrder }
				: { kind: 'code', source: withFormFields(step.code, code, inputs, values).trim(), slide: '-', ...runOrder });
		}
	}
	const references = referencesText(data);
	if (references) {
		cells.push({ kind: 'markdown', source: references, slide: 'slide' });
	}
	// A notebook runs from top to bottom: code that runs before code shown above it goes above it
	return inRunOrder(cells, cell => cell.kind === 'code', cell => cell.runOrder);
}
