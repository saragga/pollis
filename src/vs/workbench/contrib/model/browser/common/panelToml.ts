/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The TOML of a panel written from its data, of any style: as Open as Panel writes it for a notebook that Open as
// Notebook made from a Classical panel, and as Save Panel As writes a panel built into Pollis. Read again by
// tomlToPanelData (tomlPanelData.ts), it gives the same data, so that the panel is the one it was written from. And the
// TOML of any tree of tables, as Import a Notebook as a Panel writes a Wild panel's. It writes what parseToml reads:
// strings in single quotes, or in blocks of three quotes when
// they hold a line break, a backslash or both kinds of quotes; arrays on one line; tables and arrays of tables under
// their dotted names.
// No runtime imports: build/pollis/panelRoundTrip.ts runs this file directly under Node.

import type { IModelStep, IScaffoldPanelData } from './model.types.js';
import type { TomlValue } from './tomlPanelData.js';

/**
 * What the `[meta]` of a panel's TOML says besides what its data holds: its title and view type; for a Classical panel,
 * the tab it opens on and the Decision Table's first heading; for another, the command that opens it, when it has one.
 */
export interface IPanelTomlMeta {
	readonly title: string;
	readonly viewType: string;
	readonly defaultModel?: string;
	readonly decisionFirstColumn?: string;
	readonly pageCommand?: string;
}

/**
 * The tables of a Classical panel's data that its TOML holds as they are, in the order tomlToPanelData reads them. The
 * notebooks of `notebooks` are not among them: tomlToPanelData makes that list from the notebook sections.
 */
const PASSED_TABLES = ['models', 'bullets', 'decisionRows', 'notes', 'explore', 'codeBranches', 'actionGroups', 'inputs', 'collections', 'packages', 'wikis', 'notebookSections', 'references'] as const;

/** A key that parseToml reads as one name: letters, digits, `_` and `-`. */
function isBareKey(key: string): boolean {
	return /^[\w-]+$/.test(key);
}

/** Whether `value` is a table: an object that is not an array. */
function isTable(value: unknown): value is TomlValue {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** A copy of `value` without the citations that tomlToPanelData adds to every table that names a work by its key (`cite`). */
function withoutCitations(value: unknown): unknown {
	if (Array.isArray(value)) {
		return value.map(withoutCitations);
	}
	if (!isTable(value)) {
		return value;
	}
	const cited = typeof value.cite === 'string';
	return Object.fromEntries(Object.entries(value).filter(([key]) => !(cited && key === 'citation')).map(([key, item]) => [key, withoutCitations(item)]));
}

/** A number as parseToml reads it back: an integer, or digits on both sides of a point, never an exponent. */
function numberText(value: number, where: string): string {
	if (!Number.isFinite(value) || Object.is(value, -0)) {
		throw new Error(`${where}: the number ${value} cannot be written in TOML`);
	}
	if (Number.isInteger(value) && Math.abs(value) <= Number.MAX_SAFE_INTEGER) {
		return String(value);
	}
	for (let digits = 1; digits <= 20; digits++) {
		const text = value.toFixed(digits);
		if (/^-?\d+\.\d+$/.test(text) && parseFloat(text) === value) {
			return text;
		}
	}
	throw new Error(`${where}: the number ${value} cannot be written in TOML`);
}

/** A string on one line as parseToml reads it back: in single quotes, which it reads as they are, else in double quotes; none when neither can hold it. */
function inlineString(value: string): string | undefined {
	if (/[\r\n]/.test(value)) {
		return undefined;
	}
	if (!value.includes(`'`)) {
		return `'${value}'`;
	}
	// In double quotes, parseToml reads \" as a quote; a backslash of the text could be read as the start of another escape
	return value.includes('\\') || value.includes('"') ? undefined : `"${value}"`;
}

/** An item of an array on one line: a string, a number or a boolean. */
function arrayItemText(value: unknown, where: string): string {
	if (typeof value === 'string') {
		// In single quotes, read as they are; else in double quotes, with its backslashes, quotes and line breaks escaped
		return !/['\r\n]/.test(value) ? `'${value}'` : `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\t/g, '\\t')}"`;
	}
	if (typeof value === 'number') {
		return numberText(value, where);
	}
	if (typeof value === 'boolean') {
		return String(value);
	}
	throw new Error(`${where}: an array of ${Array.isArray(value) ? 'arrays' : typeof value} cannot be written in TOML`);
}

/** The lines of `key = value` for a string, a number, a boolean or an array of them. */
function keyValueLines(key: string, value: unknown, where: string): string[] {
	if (typeof value === 'string') {
		const inline = inlineString(value);
		if (inline !== undefined) {
			return [`${key} = ${inline}`];
		}
		// A block, ended by the first line that is only its three quotes
		const lines = value.split('\n');
		const quote = [`'''`, '"""'].find(candidate => !lines.some(line => line.trimEnd() === candidate));
		if (!quote || value.includes('\r')) {
			throw new Error(`${where}: the string of ${key} cannot be written in TOML`);
		}
		return [`${key} = ${quote}`, ...lines, quote];
	}
	if (typeof value === 'number') {
		return [`${key} = ${numberText(value, where)}`];
	}
	if (typeof value === 'boolean') {
		return [`${key} = ${value}`];
	}
	if (Array.isArray(value)) {
		return [`${key} = [${value.map(item => arrayItemText(item, `${where}.${key}`)).join(', ')}]`];
	}
	throw new Error(`${where}: the value of ${key} cannot be written in TOML`);
}

/**
 * The lines of the table `table` named `path` (its dotted name, the names of the arrays it is in among them): its keys
 * and values first, as TOML wants them before any table under it, then the tables under it, then its arrays of
 * tables, each table of an array under `[[path.key]]`.
 */
function tableLines(table: TomlValue, path: string): string[] {
	const where = path || 'the TOML';
	const values: string[] = [];
	const tables: string[] = [];
	const arrays: string[] = [];
	for (const [key, value] of Object.entries(table)) {
		if (value === undefined || value === null) {
			continue;
		}
		if (!isBareKey(key)) {
			throw new Error(`${where}: the key ${JSON.stringify(key)} cannot be written in TOML`);
		}
		const name = path ? `${path}.${key}` : key;
		if (isTable(value)) {
			tables.push('', `[${name}]`, ...tableLines(value, name));
		} else if (Array.isArray(value) && value.length && value.every(isTable)) {
			for (const item of value) {
				arrays.push('', `[[${name}]]`, ...tableLines(item, name));
			}
		} else if (Array.isArray(value) && value.some(isTable)) {
			throw new Error(`${where}: the array ${key} mixes tables and values, which TOML cannot write`);
		} else {
			values.push(...keyValueLines(key, value, where));
		}
	}
	return [...values, ...tables, ...arrays];
}

/**
 * The TOML of the Classical panel whose data is `data` and whose `[meta]` is `meta`, with `comments` at its top: the
 * tables tomlToPanelData reads, which give `data` again. Throws when the data is not a Classical panel's, or holds a
 * value parseToml cannot read back.
 */
export function classicalPanelToml(data: IScaffoldPanelData, meta: IPanelTomlMeta, comments: readonly string[] = []): string {
	if (data.style) {
		throw new Error(`The panel is a ${data.style} panel, not a Classical one`);
	}
	return panelDataToml(data, meta, comments);
}

/**
 * A copy of the table `table` without its keys whose value is an empty string or array, which tomlToPanelData reads as
 * when they are not there; but for `codeTitle`, which empty says that a code box has no title.
 */
function withoutEmpty(table: TomlValue): TomlValue {
	return Object.fromEntries(Object.entries(table).filter(([key, value]) => key === 'codeTitle' || (value !== '' && !(Array.isArray(value) && !value.length))));
}

/**
 * A step of a Time Arrow panel, or of a row of a Minimal one, as its `[[steps]]` table has it: its table under the keys
 * `tableColumns`, `tableAfter`, `tableWhen`, `tableCiteColumn` and `tableRows`, and its sub-steps under `substeps`.
 */
function stepTable(step: IModelStep): TomlValue {
	const { table, substeps, ...rest } = step;
	return withoutEmpty({
		...rest as unknown as TomlValue,
		...(table ? {
			tableColumns: [...table.columns],
			...(table.after ? { tableAfter: table.after } : {}),
			...(table.when ? { tableWhen: table.when } : {}),
			tableCiteColumn: table.citeColumn,
			tableRows: table.rows as unknown as TomlValue[],
		} : {}),
		...(substeps?.length ? { substeps: substeps.map(stepTable) } : {}),
	});
}

/** The fields of a row of a Minimal panel's `[[rows]]`, which a column cannot be named, its value being under its name in the same table. */
const ROW_FIELDS: readonly string[] = ['id', 'title', 'subtitle', 'description', 'code', 'codeTitle', 'steps'];

/** The tables of the middle of a panel of another style than Classical: its steps, its rows and columns, its sections, or its catalogue. */
function styleTables(data: IScaffoldPanelData): TomlValue {
	switch (data.style) {
		case 'timeArrow': {
			const matrix = data.matrix;
			return {
				...(matrix && (matrix.columns.length || matrix.rows.length) ? { matrix: { columns: [...matrix.columns], rows: matrix.rows.map(cells => ({ cells: [...cells] })) } } : {}),
				...(data.timings ? { timings: { file: data.timings.file, code: data.timings.code } } : {}),
				steps: (data.steps ?? []).map(stepTable),
			};
		}
		case 'minimal': {
			const columns = data.columns ?? [];
			return {
				columns: columns.map(column => ({ id: column.id, label: column.label })),
				rows: (data.rows ?? []).map(row => {
					const { cells, steps, ...rest } = row;
					const taken = columns.find(column => ROW_FIELDS.includes(column.id));
					if (taken) {
						throw new Error(`The column ${taken.id} has the name of a field of a row, which TOML cannot tell apart`);
					}
					return withoutEmpty({
						...rest as unknown as TomlValue,
						...Object.fromEntries(columns.map((column, index) => [column.id, cells[index] ?? ''])),
						steps: steps.map(stepTable),
					});
				}),
			};
		}
		case 'wild':
			return {
				sections: (data.sections ?? []).map(section => withoutEmpty({
					id: section.id,
					title: section.title,
					blocks: section.blocks as unknown as TomlValue[],
					groups: section.groups.map(group => withoutEmpty({
						id: group.id,
						title: group.title,
						blocks: group.blocks as unknown as TomlValue[],
						cards: group.cards.map(card => withoutEmpty({ id: card.id, title: card.title, blocks: card.blocks as unknown as TomlValue[] })),
					})),
				})),
			};
		case 'catalogue':
			// The page saved and the rows it showed, as they are
			return data.catalogue ? { catalogue: data.catalogue as unknown as TomlValue } : {};
		default:
			return {};
	}
}

/**
 * The TOML of the panel, of any style, whose data is `data` and whose `[meta]` is `meta`, with `comments` at its top:
 * the tables tomlToPanelData reads, which give `data` again. Throws when the data holds a value parseToml cannot read
 * back.
 */
export function panelDataToml(data: IScaffoldPanelData, meta: IPanelTomlMeta, comments: readonly string[] = []): string {
	const panel = data as unknown as TomlValue;
	const tree: TomlValue = {
		meta: data.style ? {
			title: meta.title,
			viewType: meta.viewType,
			...(meta.pageCommand ? { pageCommand: meta.pageCommand } : {}),
			style: data.style,
			...(data.intro ? { intro: data.intro } : {}),
			...(data.style === 'timeArrow' && data.flowchart ? { flowchart: true } : {}),
			...(data.style === 'minimal' && data.rowTitle ? { rowTitle: data.rowTitle } : {}),
			...(data.style === 'wild' && data.template ? { template: data.template } : {}),
		} : {
			title: meta.title,
			viewType: meta.viewType,
			...(meta.defaultModel ? { defaultModel: meta.defaultModel } : {}),
			...(meta.decisionFirstColumn ? { decisionFirstColumn: meta.decisionFirstColumn } : {}),
		},
	};
	if (data.layout) {
		tree.layout = data.layout as unknown as TomlValue;
	}
	if (data.requires?.length) {
		tree.requires = { packages: data.requires };
	}
	for (const key of PASSED_TABLES) {
		const value = key === 'packages'
			// tomlToPanelData gives each package its papers, always none
			? data.packages.map(({ papers: _papers, ...pkg }) => pkg)
			: panel[key];
		if (Array.isArray(value) ? value.length : value) {
			tree[key] = withoutCitations(value);
		}
	}
	// The questions of the FAQ the panel shows; its hidden ones, for the Panel FAQ test set only, are never in its data
	if (data.faq?.length) {
		tree.faq = data.faq.map(entry => ({ question: entry.question, answer: entry.answer, ...(entry.wiki ? { wiki: entry.wiki } : {}) }));
	}
	for (const [key, value] of Object.entries(styleTables(data))) {
		tree[key] = withoutCitations(value);
	}
	return panelTomlText(tree, comments);
}

/**
 * The TOML of the tables of `tree`, with `comments` at its top, each on a line of its own: what parseToml reads back
 * as `tree`. Throws when `tree` holds a value parseToml cannot read back.
 */
export function panelTomlText(tree: TomlValue, comments: readonly string[] = []): string {
	return [...comments.map(comment => `# ${comment.replace(/\s*\n\s*/g, ' ')}`), ...tableLines(tree, '')].join('\n').replace(/^\n+/, '') + '\n';
}
