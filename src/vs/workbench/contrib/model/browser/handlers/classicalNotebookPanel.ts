/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Open as Panel of a notebook that Open as Notebook made from a Classical panel: the same Classical panel again, from
// the panel's data, which the notebook keeps in its metadata (classicalNotebook.ts), and each cell's label, the part of
// the panel it is. It opens with the values chosen in its inputs when the notebook was made, or changed since in the code
// of its cells. A cell the user has not changed gives its part as the panel has it; one changed gives the panel its
// new text or code: the Key Points and the title, the Decision Table, a tab's Example Code, the label of a group of
// Next Steps, and a Next Step's label, description and code. A Next Step whose cells are all deleted is left out of the
// panel. In a notebook of every tab (Whole Panel), where a Next Step is under each tab that offers it, the panel takes
// the first of its cells changed, and a Next Step is left out when its cells are deleted under every tab. What the
// panel cannot take from the notebook is said in the notes.

import { localize } from '../../../../../nls.js';
import { IModelAction, IModelActionGroup, IModelBullet, IModelCodeBranch, IModelDecisionRow, IScaffoldPanelData } from '../common/model.types.js';
import { IJupyterCell, IJupyterNotebook, INotebookPanel } from '../common/notebookPanel.js';
import { classicalPanelToml } from '../common/panelToml.js';
import { treeWithChosenInputs } from '../common/panelUserCode.js';
import { TomlValue } from '../common/tomlPanelData.js';
import { CLASSICAL_NOTEBOOK_FORMAT, IClassicalNotebookMetadata } from './classicalNotebook.js';
import { changedInputValues, INotebookCellLabel, notebookCellHash, withoutFormFields } from './timeArrowNotebook.js';

/** Whether `value`, read from a notebook's metadata, is what Open as Notebook of a Classical panel writes there. */
function isClassicalMetadata(value: unknown): value is IClassicalNotebookMetadata {
	if (typeof value !== 'object' || value === null) {
		return false;
	}
	const pollis = value as Partial<IClassicalNotebookMetadata>;
	return pollis.format === CLASSICAL_NOTEBOOK_FORMAT && pollis.style === 'classical' && typeof pollis.panel === 'string' && /^\w+$/.test(pollis.panel)
		&& typeof pollis.title === 'string' && typeof pollis.tab === 'string' && typeof pollis.data === 'object' && pollis.data !== null && Array.isArray(pollis.data.packages);
}

/** The label of a cell, when Open as Notebook gave it one. */
function cellLabel(cell: IJupyterCell): INotebookCellLabel | undefined {
	const label = cell.metadata?.pollis as Partial<INotebookCellLabel> | undefined;
	if (typeof label?.part !== 'string' || typeof label.hash !== 'number') {
		return undefined;
	}
	return { part: label.part, hash: label.hash, ...(typeof label.tab === 'string' ? { tab: label.tab } : {}) };
}

/** The text of a cell, as Open as Notebook wrote it and its label's hash was made. */
function cellText(cell: IJupyterCell): string {
	return (Array.isArray(cell.source) ? cell.source.join('') : typeof cell.source === 'string' ? cell.source : '').replace(/\r\n/g, '\n');
}

/** Markdown as the panel's texts have it, in HTML: its characters escaped, `code` in `<code>`, bold in `<strong>`, italics in `<em>`. */
function htmlOf(markdown: string): string {
	return markdown.trim()
		.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
		.replace(/`(?<text>[^`]+)`/g, (_, text: string) => `<code>${text}</code>`)
		.replace(/\*\*(?<text>[^*]+)\*\*/g, (_, text: string) => `<strong>${text}</strong>`)
		.replace(/\*(?<text>[^*]+)\*/g, (_, text: string) => `<em>${text}</em>`);
}

/** The heading of a Markdown cell (`## text`), and the text after it. */
function headed(markdown: string): { readonly heading: string; readonly rest: string } | undefined {
	const found = /^#{1,6}\s+(?<heading>[^\n]+)(?<rest>[\s\S]*)$/.exec(markdown.trim());
	return found?.groups ? { heading: found.groups.heading.trim(), rest: found.groups.rest.trim() } : undefined;
}

/** The cells of a row of a Markdown table, `\|` read as a `|` of its text. */
function tableCells(line: string): string[] {
	return line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map(cell => cell.trim().replace(/\\\|/g, '|'));
}

/** What Open as Panel makes of a changed cell, and what it says about the cells it cannot take. */
interface IPanelEdits {
	data: IScaffoldPanelData;
	title: string;
	decisionFirstColumn: string | undefined;
	/** The parts taken from the notebook, as changed there. */
	readonly taken: string[];
	/** The parts changed in the notebook that the panel cannot take. */
	readonly left: string[];
	/** The parts whose Julia code shows only some of the lines of the panel's, for the inputs chosen. */
	readonly guarded: string[];
	/** The values chosen when the notebook was made, by the inputs' ids, null for a field left empty (an input not among them had its default), and those changed in its code. */
	readonly values: ReadonlyMap<string, string | null>;
	readonly changedValues: Map<string, string>;
}

/** The values chosen when the notebook was made, as its metadata has them. */
function notebookInputValues(pollis: IClassicalNotebookMetadata): Map<string, string | null> {
	return new Map(Object.entries(pollis.values ?? {}).filter(([, value]) => typeof value === 'string' || value === null));
}

/**
 * Takes the values of inputs changed in the code cell `part`, written from the panel's code: false when more than values
 * was changed in it, or a value otherwise than in an earlier cell.
 */
function editInputValues(edits: IPanelEdits, part: string, source: string, hash: number): boolean {
	const [area, group, item] = part.split('.');
	const branches = edits.data.codeBranches ?? [];
	const template = area === 'ExampleCode' ? (branches.find(branch => branch.model === group) ?? branches.find(branch => branch.model === '*'))?.code
		: area === 'NextSteps' ? edits.data.actionGroups?.find(found => found.id === group)?.actions.find(action => action.id === item)?.code : undefined;
	if (!template) {
		return false;
	}
	const inputs = new Map((edits.data.inputs ?? []).map(input => [input.id, input]));
	const values = new Map([...inputs].map(([id, input]) => [id, edits.values.get(id) ?? input.default ?? '']));
	const changed = changedInputValues(template, source, hash, inputs, values);
	if (!changed || [...changed].some(([id, value]) => (edits.changedValues.get(id) ?? value) !== value)) {
		return false;
	}
	changed.forEach((value, id) => edits.changedValues.set(id, value));
	return true;
}

/** The Key Points and the title, from the first cell: `# title`, Powered by, then the Key Points as a list. */
function editKeyPoints(edits: IPanelEdits, markdown: string): boolean {
	const title = /^#\s+(?<title>[^\n]+)/.exec(markdown.trim())?.groups?.title.trim();
	const items = markdown.split('\n').filter(line => /^[-*]\s+/.test(line)).map(line => line.replace(/^[-*]\s+/, ''));
	if (!title && !items.length) {
		return false;
	}
	if (title) {
		edits.title = title;
	}
	const old = edits.data.bullets ?? [];
	const bullets = items.map((item, index): IModelBullet => {
		const found = /^\*\*(?<text>.+?)\*\*\s+—\s+(?<detail>.*)$/.exec(item)?.groups;
		return { ...old[index], text: htmlOf(found?.text ?? item), detail: found ? htmlOf(found.detail) : '' };
	});
	edits.data = { ...edits.data, bullets };
	return true;
}

/** The Decision Table: its rows, each the three cells of a row of the Markdown table, and its first heading. */
function editDecisionTable(edits: IPanelEdits, markdown: string): boolean {
	const rows = markdown.split('\n').filter(line => /^\s*\|.*\|\s*$/.test(line));
	if (rows.length < 2 || !/^[\s|:-]+$/.test(rows[1])) {
		return false;
	}
	const [first] = tableCells(rows[0]);
	if (first && first !== (edits.decisionFirstColumn ?? '')) {
		edits.decisionFirstColumn = first;
	}
	const old = edits.data.decisionRows ?? [];
	const decisionRows = rows.slice(2).map((line, index): IModelDecisionRow => {
		const [task = '', context = '', purpose = ''] = tableCells(line);
		return { ...old[index], task, context, purpose };
	});
	edits.data = { ...edits.data, decisionRows };
	return true;
}

/** The Julia code of a tab: its own code branch, made from the branch it had, the one of every tab (`*`) when it had none of its own. */
function editExampleCode(edits: IPanelEdits, tab: string, code: string, part: string): boolean {
	const branches = edits.data.codeBranches ?? [];
	const index = branches.findIndex(branch => branch.model === tab);
	const from = index >= 0 ? branches[index] : branches.find(branch => branch.model === '*');
	if (!from || tab.startsWith('+')) {
		return false;
	}
	if (/\{\{\?/.test(from.code)) {
		edits.guarded.push(part);
	}
	const inputs = new Map((edits.data.inputs ?? []).map(input => [input.id, input]));
	const branch: IModelCodeBranch = { ...from, model: tab, code: withoutFormFields(from.code, code, inputs) };
	edits.data = { ...edits.data, codeBranches: index >= 0 ? branches.map((item, at) => at === index ? branch : item) : [...branches, branch] };
	return true;
}

/** The groups of Next Steps with the group `group` changed by `change`, or its Next Step `action` when given. */
function withGroup(data: IScaffoldPanelData, group: string, change: (found: IModelActionGroup) => IModelActionGroup): IScaffoldPanelData {
	return { ...data, actionGroups: (data.actionGroups ?? []).map(item => item.id === group ? change(item) : item) };
}

/** A Next Step's label and description, from its Markdown cell (`### label`, then its description), or its code, from its code cell. */
function editNextStep(edits: IPanelEdits, group: string, id: string, cell: IJupyterCell, source: string, part: string): boolean {
	const action = edits.data.actionGroups?.find(item => item.id === group)?.actions.find(item => item.id === id);
	if (!action) {
		return false;
	}
	let changed: IModelAction;
	if (cell.cell_type === 'code') {
		if (/\{\{\?/.test(action.code)) {
			edits.guarded.push(part);
		}
		const inputs = new Map((edits.data.inputs ?? []).map(input => [input.id, input]));
		changed = { ...action, code: withoutFormFields(action.code, source, inputs) };
	} else {
		const text = headed(source);
		// A query of Query in SQL is in its Markdown cell, in a block of SQL
		if (!text || /```sql/.test(text.rest)) {
			return false;
		}
		changed = { ...action, label: text.heading, desc: htmlOf(text.rest) };
	}
	edits.data = withGroup(edits.data, group, found => ({ ...found, actions: found.actions.map(item => item.id === id ? changed : item) }));
	return true;
}

/** Applies a changed cell, labelled `part`, to the panel; false when the panel cannot take it. */
function editPart(edits: IPanelEdits, part: string, cell: IJupyterCell, source: string): boolean {
	const [area, group, item] = part.split('.');
	const markdown = cell.cell_type === 'markdown';
	switch (area) {
		case 'KeyPoints':
			return markdown && editKeyPoints(edits, source);
		case 'DecisionTable':
			return markdown && editDecisionTable(edits, source);
		case 'ExampleCode':
			return !markdown && !!group && editExampleCode(edits, group, source, part);
		case 'NextSteps': {
			if (group && item) {
				return editNextStep(edits, group, item, cell, source, part);
			}
			const heading = markdown && group ? headed(source)?.heading : undefined;
			if (!heading) {
				return false;
			}
			edits.data = withGroup(edits.data, group, found => ({ ...found, label: heading }));
			return true;
		}
		default:
			return false;
	}
}

/** Names of parts as the notes list them: each in backticks, joined by commas. */
function partNames(parts: readonly string[]): string {
	return [...new Set(parts)].map(part => `\`${part}\``).join(', ');
}

/**
 * The Classical panel of a notebook that Open as Notebook made from it, `fileName`, as its cells are now: undefined
 * when the notebook does not keep a Classical panel's data in its metadata.
 */
export function classicalNotebookPanel(notebook: IJupyterNotebook, fileName: string): INotebookPanel | undefined {
	const pollis = notebook.metadata?.pollis;
	if (!isClassicalMetadata(pollis)) {
		return undefined;
	}
	const edits: IPanelEdits = { data: pollis.data, title: pollis.title, decisionFirstColumn: pollis.decisionFirstColumn, taken: [], left: [], guarded: [], values: notebookInputValues(pollis), changedValues: new Map() };
	const cells = notebook.cells ?? [];
	let added = 0;
	const present = new Set<string>();
	// The text of a part's cell taken, by part and kind of cell, so that the same part changed otherwise under a later tab is not taken again
	const takenCells = new Map<string, string>();
	const again: string[] = [];
	for (const cell of cells) {
		const label = cellLabel(cell);
		const source = cellText(cell);
		if (!label) {
			added += source.trim() ? 1 : 0;
			continue;
		}
		present.add(label.part);
		if (label.hash === notebookCellHash(source)) {
			continue;
		}
		const key = `${label.part}:${cell.cell_type}`;
		const first = takenCells.get(key);
		if (first !== undefined) {
			if (first !== source) {
				again.push(label.tab ? `${label.part} (${label.tab})` : label.part);
			}
			continue;
		}
		if (cell.cell_type === 'code' && editInputValues(edits, label.part, source, label.hash)) {
			continue;
		}
		if (editPart(edits, label.part, cell, source)) {
			edits.taken.push(label.part);
			takenCells.set(key, source);
		} else {
			edits.left.push(label.part);
		}
	}
	// A Next Step the notebook was written with and has no cell of now: deleted in the notebook, and so from the panel
	const deleted = (Array.isArray(pollis.exported) ? pollis.exported : []).filter(part => /^NextSteps\.[\w-]+\.[\w-]+$/.test(part) && !present.has(part));
	for (const part of deleted) {
		const [, group, id] = part.split('.');
		edits.data = withGroup(edits.data, group, found => ({ ...found, actions: found.actions.filter(action => action.id !== id) }));
	}
	if (deleted.length) {
		edits.data = { ...edits.data, actionGroups: (edits.data.actionGroups ?? []).filter(group => group.actions.length) };
	}

	const notes: string[] = [];
	if (edits.changedValues.size) {
		const labels = [...edits.changedValues].map(([id, value]) => `${edits.data.inputs?.find(input => input.id === id)?.label ?? id} = ${value}`);
		notes.push(localize('classicalNotebookPanel.values', "The inputs open with the values changed in the notebook: {0}.", labels.join(', ')));
	}
	if (edits.taken.length) {
		notes.push(localize('classicalNotebookPanel.taken', "Taken from the notebook as changed there: {0}.", partNames(edits.taken)));
	}
	if (edits.guarded.length) {
		notes.push(localize('classicalNotebookPanel.guarded', "The code of {0} is now as the notebook shows it, for the inputs chosen: its lines for other choices are left out.", partNames(edits.guarded)));
	}
	if (again.length) {
		notes.push(localize('classicalNotebookPanel.again', "Changed under more than one tab, so the panel takes only the first change of each: {0}.", partNames(again)));
	}
	if (deleted.length) {
		notes.push(localize('classicalNotebookPanel.deleted', "Left out of the panel, as their cells are deleted in the notebook: {0}.", partNames(deleted)));
	}
	if (edits.left.length) {
		notes.push(localize('classicalNotebookPanel.left', "Changed in the notebook, but not in the panel, which takes only its title, Key Points, Decision Table, Example Code and Next Steps: {0}.", partNames(edits.left)));
	}
	if (added) {
		notes.push(added === 1
			? localize('classicalNotebookPanel.added', "A cell added in the notebook is not in the panel.")
			: localize('classicalNotebookPanel.addedMany', "{0} cells added in the notebook are not in the panel.", added));
	}
	const data = treeWithChosenInputs(edits.data as unknown as TomlValue, new Map([...edits.values, ...edits.changedValues])) as unknown as IScaffoldPanelData;
	const toml = classicalPanelToml(data, {
		title: edits.title,
		viewType: `pollis.${pollis.panel}`,
		...(pollis.defaultModel ? { defaultModel: pollis.defaultModel } : {}),
		...(edits.decisionFirstColumn ? { decisionFirstColumn: edits.decisionFirstColumn } : {}),
	}, [`The panel ${edits.title}, made by Open as Panel from the notebook ${fileName}, which Open as Notebook made from it.`, ...notes]);
	return { id: pollis.panel, title: edits.title, toml, notes };
}
