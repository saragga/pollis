/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// No runtime imports: the build (build/lib/toml-to-ts.ts) runs this file directly under Node.
import type { IModelAction, IModelFaq, IModelFaqItem, IModelInput, IModelInputButton, IModelStep, IModelStepTable, IModelStepView, IModelWiki, IOwnSkin, IPanelLayout, IScaffoldPanelData, IWildBlock, IWildCard, IWildGroup, IWildSection, PanelPart, PanelSkin, SkinFont } from './model.types.js';

/** A table of a parsed TOML file. */
export interface TomlValue {
	[key: string]: unknown;
}

/**
 * Navigate a dotted path in an object, creating intermediate objects as needed.
 * Returns the parent object and the final key.
 */
function navigatePath(root: TomlValue, dotPath: string): { parent: TomlValue; key: string } {
	const parts = dotPath.split('.');
	let current: TomlValue = root;
	for (let i = 0; i < parts.length - 1; i++) {
		const part = parts[i];
		if (!Object.hasOwn(current, part)) {
			current[part] = {};
		}
		// A table under an array of tables, such as [a.b] after [[a]], belongs to the array's last element
		const next = current[part];
		current = (Array.isArray(next) && next.length ? next[next.length - 1] : next) as TomlValue;
	}
	return { parent: current, key: parts[parts.length - 1] };
}

/**
 * Parse a subset of TOML sufficient for Pollis webview metadata files.
 * Supports: [section], [[array-of-tables]], dotted keys in section names,
 * multiline strings (triple-quoted), inline arrays, booleans, integers, floats.
 */
export function parseToml(content: string): TomlValue {
	const result: TomlValue = {};
	// currentSection is where key=value pairs go
	let currentSection: TomlValue = result;
	// Track the last element added for each array path so nested [[a.b]] appends to last a element
	const lastArrayElement = new Map<string, TomlValue>();

	// Normalize line endings
	const lines = content.replace(/\r\n/g, '\n').split('\n');
	let i = 0;

	while (i < lines.length) {
		const raw = lines[i];
		const line = raw.trim();

		// Skip empty lines and comments
		if (!line || line.startsWith('#')) {
			i++;
			continue;
		}

		// [[array-of-tables]]
		if (line.startsWith('[[') && line.endsWith(']]')) {
			const arrayPath = line.slice(2, -2).trim();
			const parts = arrayPath.split('.');

			// Find the longest prefix that is a known array, to support [[parent.child]]
			// e.g. [[notebookSections.notebooks]] -> parent path is "notebookSections", child is "notebooks"
			let parentPath = '';
			let parentEl: TomlValue | null = null;
			for (let p = parts.length - 1; p >= 1; p--) {
				const prefix = parts.slice(0, p).join('.');
				if (lastArrayElement.has(prefix)) {
					parentPath = prefix;
					parentEl = lastArrayElement.get(prefix)!;
					break;
				}
			}

			if (parentEl !== null) {
				// Nested array: append under the last element of the parent array
				const childKey = parts.slice(parentPath.split('.').length).join('.');
				const { parent, key } = navigatePath(parentEl, childKey);
				if (!Array.isArray(parent[key])) {
					parent[key] = [];
				}
				const arr = parent[key] as TomlValue[];
				const newObj: TomlValue = {};
				arr.push(newObj);
				currentSection = newObj;
				lastArrayElement.set(arrayPath, newObj);
			} else {
				// Top-level array: navigate from root
				const { parent, key } = navigatePath(result, arrayPath);
				if (!Array.isArray(parent[key])) {
					parent[key] = [];
				}
				const arr = parent[key] as TomlValue[];
				const newObj: TomlValue = {};
				arr.push(newObj);
				currentSection = newObj;
				lastArrayElement.set(arrayPath, newObj);
			}
			i++;
			continue;
		}

		// [section]
		if (line.startsWith('[') && line.endsWith(']') && !line.startsWith('[[')) {
			const sectionPath = line.slice(1, -1).trim();

			const { parent, key } = navigatePath(result, sectionPath);
			if (!Object.hasOwn(parent, key)) {
				parent[key] = {};
			}
			currentSection = parent[key] as TomlValue;
			i++;
			continue;
		}

		// Key = value
		const eqIndex = line.indexOf('=');
		if (eqIndex > 0) {
			const key = line.slice(0, eqIndex).trim();
			const valueStart = line.slice(eqIndex + 1).trim();

			// Multiline string: triple single or double quotes
			if (valueStart === `'''` || valueStart === '"""') {
				const quote = valueStart;
				i++;
				const mlLines: string[] = [];
				while (i < lines.length) {
					if (lines[i].trimEnd() === quote) {
						i++;
						break;
					}
					mlLines.push(lines[i]);
					i++;
				}
				currentSection[key] = mlLines.join('\n');
				continue;
			}

			// Value on the same line as key (might start with triple-quote inline)
			if (valueStart.startsWith(`'''`) && valueStart !== `'''` && valueStart.endsWith(`'''`) && valueStart.length > 6) {
				currentSection[key] = valueStart.slice(3, -3);
				i++;
				continue;
			}
			if (valueStart.startsWith('"""') && valueStart !== '"""' && valueStart.endsWith('"""') && valueStart.length > 6) {
				currentSection[key] = valueStart.slice(3, -3);
				i++;
				continue;
			}

			// An array over several lines: the lines that follow, comments left out, until its brackets close
			if (valueStart.startsWith('[') && openBrackets(valueStart) > 0) {
				const parts = [valueStart];
				i++;
				while (i < lines.length && openBrackets(parts.join(' ')) > 0) {
					const next = lines[i].trim();
					if (next && !next.startsWith('#')) {
						parts.push(next);
					}
					i++;
				}
				currentSection[key] = parseValue(parts.join(' '));
				continue;
			}

			currentSection[key] = parseValue(valueStart);
			i++;
			continue;
		}

		i++;
	}

	return result;
}

/** How many of the brackets of `text` are still open, those inside strings not counted. */
function openBrackets(text: string): number {
	let open = 0;
	let quote = '';
	for (let index = 0; index < text.length; index++) {
		const character = text[index];
		if (quote) {
			if (character === '\\' && quote === '"') {
				index++;
			} else if (character === quote) {
				quote = '';
			}
		} else if (character === '"' || character === `'`) {
			quote = character;
		} else if (character === '[') {
			open++;
		} else if (character === ']') {
			open--;
		}
	}
	return open;
}

function parseValue(str: string): unknown {
	// Multiline / triple-quoted strings that are complete on one token
	if (str.startsWith(`'''`) && str.endsWith(`'''`) && str.length >= 6) {
		return str.slice(3, -3);
	}
	if (str.startsWith('"""') && str.endsWith('"""') && str.length >= 6) {
		return str.slice(3, -3);
	}

	// Double-quoted string: its escapes read in one pass, so that an escaped backslash is never read with the letter after it
	if (str.startsWith('"') && str.endsWith('"') && str.length >= 2) {
		return str.slice(1, -1).replace(/\\(?<escaped>.)/g, (whole, escaped: string) => escaped === 'n' ? '\n' : escaped === 't' ? '\t' : escaped === '"' || escaped === '\\' ? escaped : whole);
	}

	// Single-quoted string (literal — no escapes)
	if (str.startsWith('\'') && str.endsWith('\'') && str.length >= 2) {
		return str.slice(1, -1);
	}

	// Boolean
	if (str === 'true') { return true; }
	if (str === 'false') { return false; }

	// Number
	if (/^-?\d+$/.test(str)) { return parseInt(str, 10); }
	if (/^-?\d+\.\d+$/.test(str)) { return parseFloat(str); }

	// Inline array
	if (str.startsWith('[') && str.endsWith(']')) {
		const inner = str.slice(1, -1).trim();
		if (!inner) { return []; }
		// Split respecting quoted strings, and the escapes of those in double quotes
		const items: unknown[] = [];
		let current = '';
		let inQuote: string | null = null;
		let escaped = false;
		for (const ch of inner) {
			if (inQuote) {
				current += ch;
				if (escaped) {
					escaped = false;
				} else if (ch === '\\' && inQuote === '"') {
					escaped = true;
				} else if (ch === inQuote) {
					inQuote = null;
				}
			} else if (ch === '"' || ch === '\'') {
				inQuote = ch;
				current += ch;
			} else if (ch === ',') {
				items.push(parseValue(current.trim()));
				current = '';
			} else {
				current += ch;
			}
		}
		if (current.trim()) { items.push(parseValue(current.trim())); }
		return items;
	}

	return str;
}

/** The fewest and the most options of a hidden question of the FAQ, the right one among them. */
export const FAQ_FEWEST_CHOICES = 4;
export const FAQ_MOST_CHOICES = 10;
/** The longest option of a hidden question, in characters. */
const FAQ_LONGEST_CHOICE = 200;
/** Options that do not choose: they let a model answer without knowing which option is right. */
const FAQ_NOT_CHOOSING = /\b(?:all|none) of the (?:above|others)\b|\bboth [a-j] and [a-j]\b|\bneither [a-j] nor [a-j]\b/i;

const faqText = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const faqList = (value: unknown) => Array.isArray(value) ? value.map(item => typeof item === 'string' ? item.trim() : '') : undefined;

/**
 * What is wrong with the `[[faq]]` entries of a parsed panel TOML, each named by its question: errors, which stop the
 * build, and warnings. A shown entry has an answer and no options; a hidden one is a closed question, with its right
 * option, `right`, from 3 to 9 wrong ones, `wrong`, and an optional `explanation`, and no answer.
 */
export function faqProblems(data: TomlValue): { readonly errors: string[]; readonly warnings: string[] } {
	const errors: string[] = [];
	const warnings: string[] = [];
	const entries = Array.isArray(data.faq) ? data.faq as TomlValue[] : [];
	for (const [index, entry] of entries.entries()) {
		const question = faqText(entry.question);
		const name = question ? `"${question}"` : `FAQ entry ${index + 1}`;
		if (!question) {
			errors.push(`${name} has no question`);
		}
		if (entry.hidden !== true) {
			if (!faqText(entry.answer)) {
				errors.push(`${name} is shown and has no answer`);
			}
			if (entry.right !== undefined || entry.wrong !== undefined) {
				errors.push(`${name} is shown and has options: only a hidden question is closed`);
			}
			continue;
		}
		if (entry.answer !== undefined) {
			errors.push(`${name} is hidden and has an answer: a hidden question has its options, right and wrong`);
		}
		const right = faqText(entry.right);
		const wrong = faqList(entry.wrong);
		if (!right || !wrong) {
			errors.push(`${name} is hidden and has no ${!right ? 'right option' : 'wrong options'}`);
			continue;
		}
		const choices = [right, ...wrong];
		if (choices.length < FAQ_FEWEST_CHOICES || choices.length > FAQ_MOST_CHOICES) {
			errors.push(`${name} has ${choices.length} options: from ${FAQ_FEWEST_CHOICES} to ${FAQ_MOST_CHOICES}, the right one among them`);
		}
		if (choices.some(choice => !choice)) {
			errors.push(`${name} has an empty option`);
		}
		const normal = choices.map(choice => choice.toLowerCase().replace(/\s+/g, ' '));
		if (new Set(normal).size < normal.length) {
			errors.push(`${name} has the same option twice`);
		}
		for (const choice of choices.filter(choice => FAQ_NOT_CHOOSING.test(choice))) {
			errors.push(`${name} has an option that does not choose: "${choice}"`);
		}
		for (const choice of choices.filter(choice => choice.length > FAQ_LONGEST_CHOICE)) {
			errors.push(`${name} has an option longer than ${FAQ_LONGEST_CHOICE} characters: "${choice.slice(0, 40)}..."`);
		}
		if (entry.explanation !== undefined && typeof entry.explanation !== 'string') {
			errors.push(`${name} has an explanation that is not text`);
		}
		// A right option much the longest is a clue that models learn
		if (wrong.length && right.length > 1.5 * Math.max(...wrong.map(choice => choice.length))) {
			warnings.push(`${name}: the right option is much the longest`);
		}
		if (!faqText(entry.explanation)) {
			warnings.push(`${name} has no explanation`);
		}
	}
	return { errors, warnings };
}

/**
 * The questions of the `[[faq]]` table of a parsed panel TOML, those without a question or an answer left out: a
 * hidden one with its right option as its answer and its wrong options.
 */
export function panelFaq(data: TomlValue): IModelFaq[] {
	const entries = Array.isArray(data.faq) ? data.faq as TomlValue[] : [];
	return entries.flatMap(entry => {
		const question = faqText(entry.question);
		const hidden = entry.hidden === true;
		const answer = hidden ? faqText(entry.right) : faqText(entry.answer);
		const wrong = hidden ? faqList(entry.wrong)?.filter(choice => choice) : undefined;
		const explanation = hidden ? faqText(entry.explanation) : '';
		if (!question || !answer || (hidden && !wrong?.length)) {
			return [];
		}
		return [{
			question,
			answer,
			...(typeof entry.wiki === 'string' && entry.wiki.trim() ? { wiki: entry.wiki.trim() } : {}),
			...(hidden ? { hidden: true, wrong } : {}),
			...(explanation ? { explanation } : {}),
		}];
	});
}

/**
 * `choices` in an order of their own, the same each time for the same `question`: the options of a closed question,
 * so that the right one is not where its author wrote it, and every run asks them in the same order.
 */
function shuffledChoices(choices: readonly string[], question: string): string[] {
	// FNV-1a of the question seeds mulberry32, which draws the Fisher-Yates shuffle
	let seed = 0x811c9dc5;
	for (const character of question) {
		seed = Math.imul(seed ^ character.codePointAt(0)!, 0x01000193);
	}
	const random = () => {
		seed = (seed + 0x6d2b79f5) | 0;
		let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
		return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
	};
	const shuffled = [...choices];
	for (let index = shuffled.length - 1; index > 0; index--) {
		const other = Math.floor(random() * (index + 1));
		[shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
	}
	return shuffled;
}

/** A label or text of a panel as plain text: without its tags, its character references read. */
function plainText(text: string): string {
	return text.replace(/<[^>]+>/g, '')
		.replace(/&#x(?<hex>[0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
		.replace(/&#(?<decimal>\d+);/g, (_, decimal: string) => String.fromCodePoint(Number(decimal)))
		.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')
		.replace(/\s+/g, ' ').trim();
}

/** The Key Points of a panel as plain text, each its words and, after a colon, what the panel says of them. */
export function panelKeyPoints(data: IScaffoldPanelData): string[] {
	return (data.bullets ?? []).map(bullet => bullet.detail?.trim() ? `${plainText(bullet.text)}: ${plainText(bullet.detail)}` : plainText(bullet.text));
}

/** The keys in PollisReferences of the works a panel cites: those of its References and the papers of its packages. */
export function panelCitedKeys(data: IScaffoldPanelData): string[] {
	const keys = [
		...data.references.map(reference => (reference as { readonly key?: string }).key),
		...data.packages.flatMap(pkg => pkg.papers.map(paper => paper.key)),
	];
	return [...new Set(keys.filter((key): key is string => !!key))];
}

/** Whether `wiki` is a page of Learn More, bundled or online, rather than a separator between them. */
function isWikiPage(wiki: IModelWiki): wiki is Exclude<IModelWiki, { readonly separator: true }> {
	return (wiki as { readonly separator?: boolean }).separator !== true;
}

/**
 * The hidden questions of the FAQ of a panel, closed questions, as the Panel FAQ test set of Evaluate Answering Models
 * holds them: each asked in the panel `title` with its options in an order of their own, with the file of the wiki
 * that answers it when the panel bundles it. The shown questions are for Learn More only: their answers are in view.
 */
export function panelFaqItems(data: TomlValue, title: string): IModelFaqItem[] {
	const panel = tomlToPanelData(data);
	return panelFaq(data).filter(entry => entry.hidden && entry.wrong).map(entry => {
		const wiki = entry.wiki ? panel.wikis.filter(isWikiPage).find(candidate => candidate.name === entry.wiki) : undefined;
		const choices = shuffledChoices([entry.answer, ...entry.wrong!], entry.question);
		return {
			source: `Panel FAQ, ${title}${entry.wiki ? `, ${entry.wiki}` : ''}`,
			context: '',
			question: entry.question,
			answer: entry.answer,
			panel: { title, packages: panel.packages.map(pkg => pkg.name), references: panelCitedKeys(panel) },
			...(wiki?.bundled ? { wikiFile: wiki.file } : {}),
			hidden: true,
			choices,
			rightChoice: choices.indexOf(entry.answer),
			...(entry.explanation ? { explanation: entry.explanation } : {}),
		};
	});
}

/**
 * The panel data of a parsed panel TOML, with its fields in the order the generated `*.data.ts`
 * files list them; the optional fields are present only when the TOML gives them.
 */
export function tomlToPanelData(data: TomlValue): IScaffoldPanelData {
	// Each package gets the required `papers: []` default
	const packages = ((data.packages as TomlValue[] | undefined) ?? []).map(pkg => ({ ...pkg, papers: [] }));
	const notebookSections = (data.notebookSections as TomlValue[] | undefined) ?? [];
	// The flat list of notebooks comes from the notebook sections
	const notebooks = notebookSections.flatMap(section => Array.isArray(section.notebooks) ? section.notebooks : []);
	const panel: TomlValue = {
		packages,
		notebooks,
		notebookSections,
		wikis: (data.wikis as unknown[] | undefined) ?? [],
		references: (data.references as unknown[] | undefined) ?? [],
	};
	const optional: [string, unknown][] = [
		// [requires] packages = [...]: further packages the examples use, for the install indicator only
		['requires', (data.requires as TomlValue | undefined)?.packages],
		['models', data.models],
		['bullets', data.bullets],
		['decisionRows', data.decisionRows],
		['notes', data.notes],
		['explore', data.explore],
		['codeBranches', data.codeBranches],
		['actionGroups', data.actionGroups],
		['inputs', data.inputs],
		// [[faq]]: the hidden questions are for the Panel FAQ test set only, never in the panel's data
		['faq', panelFaq(data).filter(entry => !entry.hidden).map(({ question, answer, wiki }) => ({ question, answer, ...(wiki ? { wiki } : {}) }))],
		// [[collections]]: the curated collections of a page that lists datasets
		['collections', data.collections],
	];
	for (const [key, value] of optional) {
		if (Array.isArray(value) ? value.length : value) {
			panel[key] = value;
		}
	}
	Object.assign(panel, timeArrowData(data) ?? minimalData(data) ?? wildData(data) ?? catalogueData(data));
	citeChoices(panel, asTables(panel.references));
	return panel as unknown as IScaffoldPanelData;
}

/**
 * Each choice or step of the panel that names a work of its references by its key (`cite`) gets its citation: the authors'
 * surnames, as the wikis cite them (two joined by and, three listed, four or more the first and et al.), its year,
 * and its DOI's link, else its address. A key the references lack, or whose work is not read
 * yet (a toolbox's TOML read in the app), cites nothing.
 */
function citeChoices(value: unknown, references: readonly TomlValue[]): void {
	if (Array.isArray(value)) {
		value.forEach(item => citeChoices(item, references));
		return;
	}
	if (typeof value !== 'object' || value === null) {
		return;
	}
	const table = value as TomlValue;
	const reference = typeof table.cite === 'string' ? references.find(candidate => candidate.key === table.cite) : undefined;
	const authors = reference ? asText(reference.authors).replace(/\s*et al\.$/, '').split(';').map(name => name.split(',')[0].trim()).filter(name => name) : [];
	if (reference && authors.length && typeof reference.year === 'number') {
		const names = authors.length === 1 ? authors[0]
			: authors.length > 3 ? `${authors[0]} et al.`
			: `${authors.slice(0, -1).join(', ')} and ${authors[authors.length - 1]}`;
		const url = asText(reference.doi) ? `https://doi.org/${asText(reference.doi)}` : asText(reference.url);
		table.citation = { text: `${names}, ${reference.year}`, ...(url ? { url } : {}) };
	}
	for (const child of Object.values(table)) {
		citeChoices(child, references);
	}
}

function asTable(value: unknown): TomlValue {
	return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as TomlValue : {};
}

function asTables(value: unknown): TomlValue[] {
	return Array.isArray(value) ? value.map(asTable) : [];
}

function asText(value: unknown): string {
	return typeof value === 'string' ? value : '';
}

function asTexts(value: unknown): string[] {
	return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

/** A name that can be the id of an element of the page and the name of a file, or empty. */
function asName(value: unknown): string {
	const name = asText(value);
	return /^[\w-]+$/.test(name) ? name : '';
}

/** The `[[steps.inputs]]` of a step, those without a name left out. */
function stepInputs(value: unknown): IModelInput[] {
	return asTables(value).filter(input => asName(input.id)).map(input => {
		const kind = input.kind === 'select' || input.kind === 'radio' || input.kind === 'checkbox' || input.kind === 'slider' || input.kind === 'range' || input.kind === 'number' || input.kind === 'multiple' || input.kind === 'tags' || input.kind === 'matrix' || input.kind === 'date' || input.kind === 'time' || input.kind === 'color' || input.kind === 'textarea' || input.kind === 'library' || input.kind === 'table' || input.kind === 'columns' || input.kind === 'column' ? input.kind : undefined;
		const initial = ['string', 'number', 'boolean'].includes(typeof input.default) ? String(input.default) : undefined;
		return {
			id: asName(input.id),
			label: asText(input.label),
			...(asText(input.tooltip) ? { tooltip: asText(input.tooltip) } : {}),
			...(kind ? { kind } : {}),
			...(kind === 'range' ? { default: rangeDefault(input, initial) } : kind === 'matrix' ? { default: matrixDefault(initial, inputBounds(input).increment) } : initial === undefined ? {} : { default: initial }),
			// The value it opens with, when Save Panel As kept one that is not its default
			...(['string', 'number', 'boolean'].includes(typeof input.value) ? { value: String(input.value) } : {}),
			...(kind === 'select' || kind === 'radio' || kind === 'multiple' || kind === 'tags' ? {
				options: asTables(input.options).map(option => ({
					value: asText(option.value),
					label: asText(option.label),
					...(asText(option.when) ? { when: asText(option.when) } : {}),
					...(option.disabled === true ? { disabled: true } : {}),
					...(kind === 'radio' && asName(option.input) ? { input: asName(option.input) } : {}),
					...(kind === 'radio' && asText(option.cite) ? { cite: asText(option.cite) } : {}),
					...(kind === 'radio' && option.citeAsLabel === true ? { citeAsLabel: true } : {}),
				})),
			} : {}),
			// The least and greatest values and the increment of a slider, of one or two ends, a number field or the numbers of a matrix
			...(kind === 'slider' || kind === 'range' || kind === 'number' || kind === 'matrix' ? inputBounds(input) : {}),
			// How its Play button moves a slider
			...(kind === 'slider' && typeof input.playInterval === 'number' && input.playInterval >= 0 ? { playInterval: input.playInterval } : {}),
			...(kind === 'slider' && input.playRepeat === true ? { playRepeat: true } : {}),
			...(asText(input.when) ? { when: asText(input.when) } : {}),
			...(input.newRow === true ? { newRow: true } : {}),
			...(input.separator === true ? { separator: true } : {}),
			// An input filled from a connection of the SQL pane: the connection, the input it reads, the types of its columns
			...(kind === 'library' && asText(input.connection) ? { connection: asText(input.connection) } : {}),
			...((kind === 'table' || kind === 'columns' || kind === 'column') && asName(input.of) ? { of: asName(input.of) } : {}),
			...(kind === 'column' && asText(input.columnTypes) ? { columnTypes: asText(input.columnTypes) } : {}),
			...(asText(input.folder) ? { folder: asText(input.folder) } : {}),
			...(input.chooseFolder === false ? { chooseFolder: false } : {}),
			// Map beside the input: what is chosen on it, and the inputs that hold its numbers when they are not this one
			...(input.map === 'place' || input.map === 'area' ? { map: input.map } : {}),
			...(input.map && asTexts(input.mapInputs).filter(asName).length ? { mapInputs: asTexts(input.mapInputs).filter(asName) } : {}),
			// A file input: its extensions, the folder of its default, where Choose... opens, and its preview
			...(asTexts(input.fileTypes).length ? { fileTypes: asTexts(input.fileTypes).map(type => type.replace(/^\./, '').toLowerCase()) } : {}),
			...(asText(input.defaultFolder) ? { defaultFolder: asText(input.defaultFolder) } : {}),
			...(asText(input.chooseFrom) ? { chooseFrom: asText(input.chooseFrom) } : {}),
			...(asText(input.chooseLabel) ? { chooseLabel: asText(input.chooseLabel) } : {}),
			// Buttons after Choose... that run a command, with its argument as JSON
			...(commandButtons(input.buttons).length ? { buttons: commandButtons(input.buttons) } : {}),
			...(input.preview === true ? { preview: true } : {}),
			...(/^https:\/\//.test(asText(input.downloadUrl)) ? { downloadUrl: asText(input.downloadUrl) } : {}),
			// A file input that also takes a folder of pages, the label of its Choose a Folder..., and the pages of a default folder
			...(input.folders === true ? { folders: true } : {}),
			...(asText(input.chooseFolderLabel) ? { chooseFolderLabel: asText(input.chooseFolderLabel) } : {}),
			...(asTexts(input.downloadNames).length ? { downloadNames: asTexts(input.downloadNames) } : {}),
			// A text greyed in the empty field in place of its default, and OK beside the field that runs its step
			...(asText(input.placeholder) ? { placeholder: asText(input.placeholder) } : {}),
			...(input.okRuns === true ? { okRuns: true } : {}),
			// A text area whose lines wrap, for prose
			...(input.wrap === true ? { wrap: true } : {}),
			// A text Pollis remembers, written in again when the panel opens
			...(input.remember === true ? { remember: true } : {}),
		};
	});
}

/** The range of Julia from `low` to `high` by `increment`, as the value of a `range` input is written: `1990:2020`, or `0:0.5:3`. */
export function rangeText(low: number, high: number, increment: number): string {
	return `${low}:${increment === 1 ? '' : `${increment}:`}${high}`;
}

/** The default of a `range` input, within its bounds and by its increment: all of it when `text` is no range. */
function rangeDefault(input: TomlValue, text: string | undefined): string {
	const { min = 0, max = 100, increment = 1 } = inputBounds(input);
	const parts = (text ?? '').split(':').map(part => part.trim() ? Number(part) : NaN);
	const within = parts.length > 1 && parts.every(Number.isFinite) ? [parts[0], parts[parts.length - 1]].map(end => Math.min(max, Math.max(min, end))).sort((a, b) => a - b) : [min, max];
	return rangeText(within[0], within[1], increment);
}

/** The `min`, `max` and `increment` of a slider, a number field or a matrix that are numbers; a slider without them goes from 0 to 100 by 1. */
function inputBounds(input: TomlValue): Pick<IModelInput, 'min' | 'max' | 'increment'> {
	const number = (value: unknown) => typeof value === 'number' ? value : typeof value === 'string' && value.trim() && Number.isFinite(Number(value)) ? Number(value) : undefined;
	const slider = input.kind === 'slider' || input.kind === 'range';
	const min = number(input.min) ?? (slider ? 0 : undefined);
	const max = number(input.max) ?? (slider ? 100 : undefined);
	const increment = number(input.increment) ?? (slider ? 1 : undefined);
	return { ...(min !== undefined ? { min } : {}), ...(max !== undefined ? { max } : {}), ...(increment !== undefined && increment > 0 ? { increment } : {}) };
}

/** A number of a `matrix` input, as the source of a regular expression: an integer, a decimal, a fraction (`1/3`) or a rational (`1//3`). */
export const MATRIX_NUMBER = '[-+]?(?:\\d+\\.?\\d*|\\.\\d+)(?:[eE][-+]?\\d+)?(?://?\\d+)?';

/** The numbers of a `matrix` input, by rows, as they are written; those of a vector in a column. */
export interface IPanelMatrix {
	readonly rows: readonly (readonly string[])[];
	readonly vector: boolean;
	/** Its numbers are decimals (Float64), so that one without a fraction is written with `.0`, and the matrix keeps its type. */
	readonly decimal: boolean;
}

/**
 * The matrix or vector of numbers that `text` writes as Julia does, `[1 2; 3 4]`, `[1, 2]`, or a row on each line; undefined
 * when it is none. `increment` is that of its input: by one with a fraction, the numbers are decimals.
 */
export function matrixOf(text: string, increment = 1): IPanelMatrix | undefined {
	const written = /^\s*(?<type>Float64)?\[(?<numbers>[^[\]]*)\]\s*$/.exec(text)?.groups;
	if (!written) {
		return undefined;
	}
	const listed = written.numbers.includes(',');
	const cells = written.numbers.split(listed ? ',' : /[;\n]/).map(row => row.trim()).filter(Boolean).map(row => listed ? [row] : row.split(/\s+/));
	const number = new RegExp(`^${MATRIX_NUMBER}$`);
	if (!cells.length || cells.some(row => row.length !== cells[0].length || row.some(cell => !number.test(cell)))) {
		return undefined;
	}
	const decimal = !!written.type || !Number.isInteger(increment) || cells.some(row => row.some(cell => /[.eE]|(?<!\/)\/(?!\/)/.test(cell)));
	const rows = cells.map(row => row.map(cell => {
		const plain = cell.replace(/^\+/, '').replace(/^(?<sign>-?)\./, '$<sign>0.').replace(/\.(?!\d)/, '.0');
		return decimal && /^-?\d+$/.test(plain) ? `${plain}.0` : plain;
	}));
	return { rows, vector: rows[0].length === 1, decimal };
}

/** A matrix as the value of a `matrix` input is written: `[1 2; 3 4]`, or `[1, 2]` for a vector. */
export function matrixText(matrix: IPanelMatrix): string {
	return `[${matrix.rows.map(row => row.join(' ')).join(matrix.vector ? ', ' : '; ')}]`;
}

/** The default of a `matrix` input as its value is written: two rows and two columns of zeros when `text` is no matrix. */
function matrixDefault(text: string | undefined, increment: number | undefined): string {
	return matrixText(matrixOf(text ?? '', increment) ?? matrixOf('[0 0; 0 0]', increment)!);
}

/** The `[[steps.views]]` of a step, those of another kind or without a file left out. */
function stepViews(value: unknown): IModelStepView[] {
	const kinds: readonly IModelStepView['kind'][] = ['layout', 'lineText', 'model', 'textCompare', 'architecture', 'alphabet', 'weights', 'rules', 'tensors', 'systems', 'text', 'markdown', 'training', 'graph'];
	return asTables(value).filter(view => kinds.includes(view.kind as IModelStepView['kind']) && asText(view.file)).map(view => ({
		kind: view.kind as IModelStepView['kind'],
		file: asText(view.file),
		...(asText(view.title) ? { title: asText(view.title) } : {}),
		...(view.beside === true ? { beside: true } : {}),
		...(asText(view.when) ? { when: asText(view.when) } : {}),
		...(asText(view.empty) ? { empty: asText(view.empty) } : {}),
	}));
}

/** The `buttons` of a file input or of a step, each running a command of Pollis; those without a label or a command left out. */
function commandButtons(value: unknown): IModelInputButton[] {
	return asTables(value).filter(button => asText(button.label) && asText(button.command)).map(button => ({
		label: asText(button.label),
		command: asText(button.command),
		...(asText(button.tooltip) ? { tooltip: asText(button.tooltip) } : {}),
		...(asText(button.args) ? { args: asText(button.args) } : {}),
	}));
}

/** The `[[steps.actions]]` of a step, those without a name or code left out. */
function stepActions(value: unknown): IModelAction[] {
	return asTables(value).filter(action => asName(action.id) && asText(action.code).trim()).map(action => ({
		id: asName(action.id),
		label: asText(action.label),
		desc: asText(action.desc),
		code: asText(action.code),
		...(typeof action.codeTitle === 'string' ? { codeTitle: action.codeTitle } : {}),
		...(asText(action.when) ? { when: asText(action.when) } : {}),
		...(action.live === true ? { live: true } : {}),
	}));
}

/** The parts of a panel's page that its layout can leave out, in the order of the page. */
export const PANEL_PARTS: readonly PanelPart[] = ['poweredBy', 'juliaEnvironment', 'introduction', 'learnMore'];

/** The skins a panel's layout can name. */
export const PANEL_SKINS: readonly PanelSkin[] = ['classic', 'simple', 'lectureHall'];

/** The skin of Pollis that `value` names, if it does; discreet is the name that simple had. */
export function panelSkin(value: TomlValue[string]): PanelSkin | undefined {
	return PANEL_SKINS.find(name => name === (value === 'discreet' ? 'simple' : value));
}

/** The values a field of a skin of the user's can have. */
export const SKIN_FONTS: readonly SkinFont[] = ['interface', 'newComputerModern', 'libertinus', 'sourceSans'];
export const SKIN_WIDTHS: readonly NonNullable<IOwnSkin['width']>[] = ['narrow', 'medium', 'wide', 'full'];
export const SKIN_TABLES: readonly NonNullable<IOwnSkin['tables']>[] = ['grid', 'rules', 'lines'];
export const SKIN_CODE: readonly NonNullable<IOwnSkin['code']>[] = ['box', 'rules', 'ground'];

/** The least and the greatest size of the text of a skin of the user's, in pixels. */
export const SKIN_TEXT_SIZES: readonly [number, number] = [11, 32];

/** What a skin of the user's changes, from the table that says it; none without a name, and a field with a value it cannot have is left out. */
export function ownSkin(value: unknown): IOwnSkin | undefined {
	const table = asTable(value);
	const name = asText(table.name).replace(/\s+/g, ' ').trim();
	if (!name) {
		return undefined;
	}
	const titleFont = SKIN_FONTS.find(font => font === table.titleFont);
	const textFont = SKIN_FONTS.find(font => font === table.textFont);
	const { textSize } = table;
	const accent = asText(table.accent).toLowerCase();
	const width = SKIN_WIDTHS.find(name => name === table.width);
	const tables = SKIN_TABLES.find(name => name === table.tables);
	const code = SKIN_CODE.find(name => name === table.code);
	return {
		name,
		...(titleFont ? { titleFont } : {}),
		...(textFont ? { textFont } : {}),
		...(typeof textSize === 'number' && textSize >= SKIN_TEXT_SIZES[0] && textSize <= SKIN_TEXT_SIZES[1] ? { textSize } : {}),
		// Written in the styles of the page, so nothing but a colour
		...(/^#[0-9a-f]{6}$/.test(accent) ? { accent } : {}),
		...(width ? { width } : {}),
		...(tables ? { tables } : {}),
		...(code ? { code } : {}),
	};
}

/** The `[layout]` of a Wild or Time Arrow panel, or of a template of the user's; none when it changes nothing. */
export function panelLayout(value: unknown): { readonly layout?: IPanelLayout } {
	const table = asTable(value);
	const hidden = PANEL_PARTS.filter(part => asTexts(table.hidden).includes(part));
	const skin = panelSkin(table.skin);
	const own = ownSkin(table.ownSkin);
	const layout: IPanelLayout = {
		...(skin ? { skin } : {}),
		...(own ? { ownSkin: own } : {}),
		...(table.open === 'first' || table.open === 'none' ? { open: table.open } : {}),
		...(table.groups === 'open' || table.groups === 'closed' ? { groups: table.groups } : {}),
		...(table.code === 'first' ? { code: 'first' } : {}),
		...(hidden.length ? { hidden } : {}),
	};
	return Object.keys(layout).length ? { layout } : {};
}

/**
 * What a panel has when its `[meta]` says style = "timeArrow": `intro`, the `[matrix]` before the steps, and its
 * `[[steps]]`, each with its sections, inputs, code and actions, and the `[timings]` of its flowchart. A TOML read while
 * Pollis runs can be anyone's, so a value of another type is empty.
 */
function timeArrowData(data: TomlValue): Pick<IScaffoldPanelData, 'style' | 'intro' | 'layout' | 'matrix' | 'steps' | 'flowchart' | 'timings'> | undefined {
	const meta = asTable(data.meta);
	if (meta.style !== 'timeArrow') {
		return undefined;
	}
	const matrix = asTable(data.matrix);
	const timings = asTable(data.timings);
	return {
		style: 'timeArrow',
		intro: asText(meta.intro),
		matrix: { columns: asTexts(matrix.columns), rows: asTables(matrix.rows).map(row => asTexts(row.cells)) },
		steps: modelSteps(data.steps),
		...panelLayout(data.layout),
		...(meta.flowchart === true ? { flowchart: true } : {}),
		...(meta.flowchart === true && asText(timings.file).trim() && asText(timings.code).trim() ? { timings: { file: asText(timings.file).trim(), code: asText(timings.code) } } : {}),
	};
}

/**
 * Every step of a panel: those of a Time Arrow panel and of the rows of a Minimal one, each followed by its sub-steps.
 */
export function panelSteps(data: IScaffoldPanelData): IModelStep[] {
	return [...data.steps ?? [], ...(data.rows ?? []).flatMap(row => row.steps)].flatMap(step => [step, ...step.substeps ?? []]);
}

/**
 * The `[[steps]]` of a Time Arrow panel, or the `[[rows.steps]]` of a row of a Minimal panel; with `nested`, the
 * `[[steps.substeps]]` of a step, which have no sub-steps of their own but may belong to a route (`sets`).
 */
function modelSteps(value: unknown, nested = false): IModelStep[] {
	return asTables(value).map((step, index) => ({
		title: asText(step.title),
		...(!nested && asText(step.part) ? { part: asText(step.part) } : {}),
		...(step.optional === true ? { optional: true } : {}),
		...(step.optional === true && asText(step.optionalNote) ? { optionalNote: asText(step.optionalNote) } : {}),
		...(step.runFirst === false ? { runFirst: false } : {}),
		...(step.runFirst === false && asTexts(step.runFirstFor).length ? { runFirstFor: asTexts(step.runFirstFor) } : {}),
		...(asTexts(step.runWhen).length ? { runWhen: asTexts(step.runWhen) } : {}),
		...(step.runAllAlways === true ? { runAllAlways: true } : {}),
		...(step.alternative === true ? { alternative: true } : {}),
		...(asText(step.runAllWith) ? { runAllWith: asText(step.runAllWith) } : {}),
		...(asText(step.when) ? { when: asText(step.when) } : {}),
		...(!nested && asText(step.chosenWhen) ? { chosenWhen: asText(step.chosenWhen) } : {}),
		...(asTables(step.badges).some(badge => asText(badge.label) && asText(badge.when)) ? { badges: asTables(step.badges).filter(badge => asText(badge.label) && asText(badge.when)).map(badge => ({ label: asText(badge.label), when: asText(badge.when) })) } : {}),
		intro: asText(step.intro),
		...(commandButtons(step.buttons).length ? { buttons: commandButtons(step.buttons) } : {}),
		...(asText(step.cite) ? { cite: asText(step.cite) } : {}),
		dataset: asText(step.dataset),
		datasetText: asText(step.datasetText),
		sections: asTables(step.sections).map(section => ({
			heading: asText(section.heading), text: asText(section.text), items: asTexts(section.items),
			...(asTexts(section.flow).length ? { flow: asTexts(section.flow) } : {}),
			...(asTexts(section.arrows).length ? { arrows: asTexts(section.arrows) } : {}),
			...(asText(section.when) ? { when: asText(section.when) } : {}),
		})),
		id: asName(step.id) || String(index + 1),
		inputs: stepInputs(step.inputs),
		...(tomlCodeLanguage(step.language) ? { language: tomlCodeLanguage(step.language) } : {}),
		code: asText(step.code),
		...(typeof step.codeTitle === 'string' ? { codeTitle: step.codeTitle } : {}),
		...(Array.isArray(step.needs) ? { needs: asTexts(step.needs) } : {}),
		...runOrderOf(step),
		...(step.live === true ? { live: true } : {}),
		actions: stepActions(step.actions),
		...(stepViews(step.views).length ? { views: stepViews(step.views) } : {}),
		...(asTexts(step.tableColumns).length ? { table: stepTable(step) } : {}),
		...(!nested && asTables(step.substeps).length ? { substeps: modelSteps(step.substeps, true) } : {}),
		...(nested && /^[\w-]+=[\w-]+$/.test(asText(step.sets)) ? { sets: asText(step.sets) } : {}),
		...(nested && asTexts(step.skips).length ? { skips: asTexts(step.skips) } : {}),
		...(nested && asText(step.skipsLabel) ? { skipsLabel: asText(step.skipsLabel) } : {}),
		...(nested && asText(step.skipsWhen) ? { skipsWhen: asText(step.skipsWhen) } : {}),
	}));
}

/**
 * The table of a step: its columns (`tableColumns`), the input after whose row it is shown (`tableAfter`), its condition
 * (`tableWhen`), the column of its citations (`tableCiteColumn`, 1 by default) and its rows (`[[tableRows]]`), each
 * with its `cells`, `tooltip`, `cite` and `when`.
 */
function stepTable(step: TomlValue): IModelStepTable {
	const citeColumn = typeof step.tableCiteColumn === 'number' && Number.isInteger(step.tableCiteColumn) && step.tableCiteColumn >= 1 ? step.tableCiteColumn : 1;
	return {
		...(asName(step.tableAfter) ? { after: asName(step.tableAfter) } : {}),
		...(asText(step.tableWhen) ? { when: asText(step.tableWhen) } : {}),
		columns: asTexts(step.tableColumns),
		citeColumn,
		rows: asTables(step.tableRows).map(row => ({
			cells: asTexts(row.cells),
			...(asText(row.tooltip) ? { tooltip: asText(row.tooltip) } : {}),
			...(asText(row.cite) ? { cite: asText(row.cite) } : {}),
			...(asText(row.when) ? { when: asText(row.when) } : {}),
		})),
	};
}

/** The language of code as a panel's TOML gives it (`language = "python"`): undefined for Julia, or for what is not a language's id. */
function tomlCodeLanguage(value: unknown): string | undefined {
	return typeof value === 'string' && value !== 'julia' && /^[a-z][a-z0-9+#-]*$/.test(value) ? value : undefined;
}

/** Whether a panel has code in Julia, or none at all: false when all the code of its steps or sections is in other languages. */
export function hasJuliaCode(data: IScaffoldPanelData): boolean {
	const blocks = (data.sections ?? []).flatMap(section => [section, ...section.groups.flatMap(group => [group, ...group.cards])]).flatMap(part => part.blocks).filter(block => block.code);
	const steps = panelSteps(data).filter(step => step.code.trim() || step.actions.length);
	return !(blocks.length || steps.length) || blocks.some(block => !block.language) || steps.some(step => !step.language || step.actions.length > 0);
}

/** The place of the code of a step or block in the order in which the panel's code runs (`runOrder`), a whole number from 1, where it has one. */
function runOrderOf(table: TomlValue): { readonly runOrder?: number } {
	return typeof table.runOrder === 'number' && Number.isInteger(table.runOrder) && table.runOrder >= 1 ? { runOrder: table.runOrder } : {};
}

/** The `[[blocks]]` of a section, group or card of a Wild panel: each a text or code, the code with its language, its inputs and the title of its box; empty ones left out. */
function wildBlocks(value: unknown): IWildBlock[] {
	return asTables(value).flatMap((block): IWildBlock[] => {
		const text = asText(block.text);
		const code = asText(block.code);
		if (code.trim()) {
			const inputs = stepInputs(block.inputs);
			const language = tomlCodeLanguage(block.language);
			return [{ ...(language ? { language } : {}), code, ...(inputs.length ? { inputs } : {}), ...(typeof block.codeTitle === 'string' ? { codeTitle: block.codeTitle } : {}), ...runOrderOf(block), ...(block.live === true ? { live: true } : {}) }];
		}
		return text.trim() ? [{ text }] : [];
	});
}

/**
 * What a panel has when its `[meta]` says style = "wild": `intro` and `template`, and its `[[sections]]`, each with its
 * `[[sections.blocks]]` and `[[sections.groups]]`, and each group with its blocks and `[[sections.groups.cards]]`. A
 * section, group or card without an id is given its place.
 */
function wildData(data: TomlValue): Pick<IScaffoldPanelData, 'style' | 'intro' | 'template' | 'layout' | 'sections'> | undefined {
	const meta = asTable(data.meta);
	if (meta.style !== 'wild') {
		return undefined;
	}
	return {
		style: 'wild',
		intro: asText(meta.intro),
		template: asName(meta.template) || 'standard',
		...panelLayout(data.layout),
		sections: asTables(data.sections).map((section, index): IWildSection => ({
			id: asName(section.id) || `s${index + 1}`,
			title: asText(section.title),
			blocks: wildBlocks(section.blocks),
			groups: asTables(section.groups).map((group, groupIndex): IWildGroup => ({
				id: asName(group.id) || `s${index + 1}g${groupIndex + 1}`,
				title: asText(group.title),
				blocks: wildBlocks(group.blocks),
				cards: asTables(group.cards).map((card, cardIndex): IWildCard => ({
					id: asName(card.id) || `s${index + 1}g${groupIndex + 1}c${cardIndex + 1}`,
					title: asText(card.title),
					blocks: wildBlocks(card.blocks),
				})),
			})),
		})),
	};
}

/** The tables of `value` that have an id, a name of letters, digits, `_` and `-`, as the columns and rows of a catalogue. */
function namedTables(value: unknown): TomlValue[] {
	return asTables(value).filter(table => typeof table.id === 'string' && table.id !== '');
}

/** The rows of a catalogue's table or overview, each with its cells as tables; those without an id left out. */
function catalogueRows(value: unknown): TomlValue[] {
	return namedTables(value).map(row => row.cells === undefined ? row : { ...row, cells: Object.fromEntries(Object.entries(asTable(row.cells)).map(([key, cell]) => [key, asTable(cell)])) });
}

/**
 * What a panel has when its `[meta]` says style = "catalogue": `intro`, the page's introduction in HTML, and its
 * `[catalogue]`, the page Save Panel As saved: its columns and texts, its overview and queries, and in
 * `[catalogue.state]` the rows it showed. What the page's script reads is checked, the rest kept as written.
 */
function catalogueData(data: TomlValue): Pick<IScaffoldPanelData, 'style' | 'intro' | 'catalogue'> | undefined {
	const meta = asTable(data.meta);
	if (meta.style !== 'catalogue') {
		return undefined;
	}
	const catalogue = asTable(data.catalogue);
	const text = asTable(catalogue.text);
	const state = asTable(catalogue.state);
	const overview = catalogue.overview === undefined ? undefined : asTable(catalogue.overview);
	const queries = catalogue.queries === undefined ? undefined : asTable(catalogue.queries);
	const saved = {
		...catalogue,
		extraCss: asText(catalogue.extraCss),
		columns: namedTables(catalogue.columns),
		...(catalogue.groups === undefined ? {} : { groups: namedTables(catalogue.groups) }),
		...(catalogue.filters === undefined ? {} : { filters: namedTables(catalogue.filters) }),
		...(catalogue.actions === undefined ? {} : { actions: namedTables(catalogue.actions) }),
		...(overview ? { overview: { ...overview, columns: namedTables(overview.columns) } } : {}),
		...(queries ? { queries: { ...queries, database: asText(queries.database), file: asText(queries.file), queries: namedTables(queries.queries) } } : {}),
		...(catalogue.commands === undefined ? {} : { commands: Object.fromEntries(Object.entries(asTable(catalogue.commands)).filter(([, command]) => typeof command === 'string')) }),
		text: { count: asText(text.count), searchHint: asText(text.searchHint), noMatch: asText(text.noMatch), loading: asText(text.loading), unreadable: asText(text.unreadable) },
		state: {
			...state,
			rows: catalogueRows(state.rows),
			...(state.overview === undefined ? {} : { overview: catalogueRows(state.overview) }),
			...(state.sections === undefined ? {} : { sections: namedTables(state.sections) }),
		},
	};
	return { style: 'catalogue', intro: asText(meta.intro), catalogue: saved as unknown as IScaffoldPanelData['catalogue'] };
}

/**
 * What a panel has when its `[meta]` says style = "minimal": `intro`, and in place of Example Code a table, whose first
 * column (`rowTitle`) holds the rows' titles and the others are its `[[columns]]`. Each of its `[[rows]]` gives its
 * `title`, `subtitle`, `description`, its value in each column under the column's id, and its `code`, or its
 * `[[rows.steps]]`, as those of a Time Arrow panel. Rows and columns without a name are left out.
 */
function minimalData(data: TomlValue): Pick<IScaffoldPanelData, 'style' | 'intro' | 'rowTitle' | 'columns' | 'rows'> | undefined {
	const meta = asTable(data.meta);
	if (meta.style !== 'minimal') {
		return undefined;
	}
	const columns = asTables(data.columns).filter(column => asName(column.id)).map(column => ({ id: asName(column.id), label: asText(column.label) }));
	return {
		style: 'minimal',
		intro: asText(meta.intro),
		rowTitle: asText(meta.rowTitle),
		columns,
		rows: asTables(data.rows).filter(row => asName(row.id)).map(row => ({
			id: asName(row.id),
			title: asText(row.title),
			subtitle: asText(row.subtitle),
			description: asText(row.description),
			cells: columns.map(column => asText(row[column.id])),
			code: asText(row.code).replace(/^\n+|\s+$/g, ''),
			...(typeof row.codeTitle === 'string' ? { codeTitle: row.codeTitle } : {}),
			steps: modelSteps(row.steps),
		})),
	};
}
