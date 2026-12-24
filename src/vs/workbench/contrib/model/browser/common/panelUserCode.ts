/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The user's own code of a panel's boxes, as the page saves it in ~/.pollis/examples/<id>, put in the panel's data or
// TOML tree, under the keys the page gives its boxes: what Save Panel As writes, so that the panel saved shows the
// user's code and titles as the panel did. No runtime imports, as panelToml.ts.

import type { IModelAction, IModelCodeBranch, IModelToggle, IScaffoldPanelData } from './model.types.js';
import type { TomlValue } from './tomlPanelData.js';

/** The line a saved version of a code box starts with when the user gave the box a title of its own, as the page writes it. */
const TITLE_LINE = '# Code Title: ';

/** The user's own code of a panel, as the page saves it in ~/.pollis/examples/<id>. */
export interface IUserCode {
	/** The Example Code of each tab, by the tab's id. */
	readonly tabs: ReadonlyMap<string, string>;
	/** The code of each Next Step, step of a Time Arrow panel and other code box, by its key. */
	readonly boxes: ReadonlyMap<string, string>;
	/** The tabs the user added, in the order they were made. */
	readonly added: readonly { readonly name: string; readonly code: string }[];
}

/** A saved version of a code box: its title, when the user gave one, and its code. */
export function titled(text: string): { readonly title?: string; readonly code: string } {
	if (!text.startsWith(TITLE_LINE)) {
		return { code: text };
	}
	const end = text.indexOf('\n');
	return { title: (end < 0 ? text : text.slice(0, end)).slice(TITLE_LINE.length).trim(), code: end < 0 ? '' : text.slice(end + 1) };
}

/** A tab id for a tab the user added, `name` in letters, digits and hyphens, not one of `taken`. */
function addedTabId(name: string, taken: Set<string>): string {
	const base = `added-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'tab'}`;
	let id = base;
	for (let n = 2; taken.has(id); n++) {
		id = `${base}-${n}`;
	}
	taken.add(id);
	return id;
}

/** A Classical panel's data with the user's code in it; `used` gets the keys of the code taken. */
export function classicalWithUserCode(data: IScaffoldPanelData, code: IUserCode, used: Set<string>): IScaffoldPanelData {
	let models: IModelToggle[] = [...data.models ?? []];
	let branches: IModelCodeBranch[] = [...data.codeBranches ?? []];
	for (const [tab, text] of code.tabs) {
		const { title, code: own } = titled(text);
		if (!models.some(model => model.id === tab)) {
			continue;
		}
		used.add(tab);
		if (title !== undefined) {
			models = models.map(model => model.id === tab ? { ...model, codeTitle: title } : model);
		}
		if (own.trim()) {
			const branch: IModelCodeBranch = { model: tab, code: own };
			branches = branches.some(item => item.model === tab) ? branches.map(item => item.model === tab ? branch : item) : [...branches, branch];
		}
	}
	const taken = new Set(models.map(model => model.id));
	for (const added of code.added) {
		const { title, code: own } = titled(added.code);
		const id = addedTabId(added.name, taken);
		models = [...models, { id, label: added.name, ...(title ? { codeTitle: title } : {}) }];
		branches = [...branches, { model: id, code: own }];
	}
	const actionGroups = (data.actionGroups ?? []).map(group => ({
		...group,
		actions: group.actions.map(action => withBoxCode(action as unknown as TomlValue, action.id, code, used) as unknown as IModelAction),
	}));
	return { ...data, models, codeBranches: branches, actionGroups };
}

/** Whether `value` is a table of TOML. */
export function isTable(value: unknown): value is TomlValue {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The tables of the array of tables `value`, none when it is not one. */
export function tables(value: unknown): TomlValue[] {
	return Array.isArray(value) ? value.filter(isTable) : [];
}

/**
 * The table `table` of a code box with the user's code of the box `key` in it, and the title they gave the box under
 * `codeTitle`; `used` gets the key when there is such code.
 */
function withBoxCode(table: TomlValue, key: string, code: IUserCode, used: Set<string>): TomlValue {
	const text = code.boxes.get(key);
	if (text === undefined) {
		return table;
	}
	used.add(key);
	const { title, code: own } = titled(text);
	return { ...table, ...(own.trim() ? { code: own } : {}), ...(title !== undefined ? { codeTitle: title } : {}) };
}

/** The id of the step `step`, at `index`, as tomlToPanelData gives it: its own, else its place. */
function stepId(step: TomlValue, index: number): string {
	return typeof step.id === 'string' && /^[\w-]+$/.test(step.id) ? step.id : String(index + 1);
}

/** The actions of a step with the user's code of their boxes, whose keys are their ids, in them. */
function actionsWithUserCode(step: TomlValue, code: IUserCode, used: Set<string>): TomlValue {
	return Array.isArray(step.actions)
		? { ...step, actions: tables(step.actions).map(action => typeof action.id === 'string' ? withBoxCode(action, action.id, code, used) : action) }
		: step;
}

/**
 * The steps `steps` of a Time Arrow panel, or of a row of a Minimal one, with the user's code of their boxes in them:
 * the box of a step has the key `keyOf(id)`, that of a sub-step the step's key and the sub-step's id after a hyphen.
 */
function stepsWithUserCode(steps: unknown, keyOf: (id: string) => string, code: IUserCode, used: Set<string>): TomlValue[] {
	return tables(steps).map((step, index) => {
		const key = keyOf(stepId(step, index));
		const substeps = tables(step.substeps).map((substep, subIndex) => withBoxCode(actionsWithUserCode(substep, code, used), `${key}-${stepId(substep, subIndex)}`, code, used));
		return withBoxCode({ ...actionsWithUserCode(step, code, used), ...(Array.isArray(step.substeps) ? { substeps } : {}) }, key, code, used);
	});
}

/** Whether a block of a Wild panel's TOML holds code, as tomlToPanelData reads it: code that is not only white space. */
function isCodeBlock(block: TomlValue): boolean {
	return typeof block.code === 'string' && !!block.code.trim();
}

/**
 * The blocks of a group or card of a Wild panel with the user's code of its box in the pane, `key`: the pane shows the
 * code of its blocks as one, so the user's takes the place of the first block of code, the others left out, their
 * inputs going with it; its title goes to the group or card, under `codeTitle`.
 */
function paneCardWithUserCode(card: TomlValue, key: string, code: IUserCode, used: Set<string>): TomlValue {
	const text = code.boxes.get(key);
	const blocks = tables(card.blocks);
	const first = blocks.findIndex(isCodeBlock);
	if (text === undefined || first < 0) {
		return card;
	}
	used.add(key);
	const { title, code: own } = titled(text);
	const inputs = blocks.filter(isCodeBlock).flatMap(block => tables(block.inputs));
	return {
		...card,
		...(own.trim() ? {
			blocks: blocks.flatMap((block, index) => index === first
				? [{ ...block, code: own, ...(inputs.length ? { inputs } : {}) }]
				: isCodeBlock(block) ? [] : [block]),
		} : {}),
		...(title !== undefined ? { codeTitle: title } : {}),
	};
}

/**
 * The sections of a Wild panel's TOML with the user's code of their boxes in them: the n-th block of code of a section
 * has the key `<section>-code<n>`, the code of a group or card in the pane its id.
 */
function sectionsWithUserCode(sections: unknown, code: IUserCode, used: Set<string>): TomlValue[] {
	const idOf = (table: TomlValue, fallback: string) => typeof table.id === 'string' && /^[\w-]+$/.test(table.id) ? table.id : fallback;
	return tables(sections).map((section, index) => {
		const id = idOf(section, `s${index + 1}`);
		let codeIndex = 0;
		const blocks = tables(section.blocks).map(block => isCodeBlock(block) ? withBoxCode(block, `${id}-code${++codeIndex}`, code, used) : block);
		const groups = tables(section.groups).map((group, groupIndex) => {
			const groupId = idOf(group, `s${index + 1}g${groupIndex + 1}`);
			const cards = tables(group.cards).map((card, cardIndex) => paneCardWithUserCode(card, idOf(card, `s${index + 1}g${groupIndex + 1}c${cardIndex + 1}`), code, used));
			return { ...paneCardWithUserCode(group, groupId, code, used), ...(Array.isArray(group.cards) ? { cards } : {}) };
		});
		return { ...section, ...(Array.isArray(section.blocks) ? { blocks } : {}), ...(Array.isArray(section.groups) ? { groups } : {}) };
	});
}

/**
 * A panel's TOML tree, of a Time Arrow, Minimal or Wild panel, with the user's code of its boxes in it, the keys of
 * the page's boxes: the steps of a Time Arrow panel (`step-<id>`), the code and steps of the rows of a Minimal one
 * (`row-<id>`, `row-<id>-step-<id>`), the code of the sections, groups and cards of a Wild one; the actions of steps and
 * the Next Steps by their ids. `used` gets the keys taken.
 */
export function treeWithUserCode(tree: TomlValue, code: IUserCode, used: Set<string>): TomlValue {
	const rows = tables(tree.rows).map(row => {
		if (typeof row.id !== 'string' || !/^[\w-]+$/.test(row.id)) {
			return row;
		}
		const rowId = row.id;
		const steps = stepsWithUserCode(row.steps, id => `row-${rowId}-step-${id}`, code, used);
		return withBoxCode({ ...row, ...(Array.isArray(row.steps) ? { steps } : {}) }, `row-${rowId}`, code, used);
	});
	return {
		...tree,
		...(Array.isArray(tree.steps) ? { steps: stepsWithUserCode(tree.steps, id => `step-${id}`, code, used) } : {}),
		...(Array.isArray(tree.rows) ? { rows } : {}),
		...(Array.isArray(tree.sections) ? { sections: sectionsWithUserCode(tree.sections, code, used) } : {}),
		...(Array.isArray(tree.actionGroups) ? { actionGroups: tables(tree.actionGroups).map(group => actionsWithUserCode(group, code, used)) } : {}),
	};
}
