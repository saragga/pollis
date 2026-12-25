/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Open as Notebook of a Classical panel: its title, Powered by and Key Points, its Decision Table, the code that installs its
// packages, the Example Code of the tab chosen as its box shows it, with the inputs chosen and the user's own version
// where there is one, then the Next Steps the tab and the inputs offer, a heading for each group and for each step, with its code; the panel's
// references last. Its headings are those Import a Notebook as a Panel reads: the groups become steps, their Next
// Steps sub-steps. Its Notebook tutorials follow the Next Steps, each under its name, its own headings three levels
// down. Whole Panel writes every tab in this way, each tab's Example Code with its Next Steps under it, a level down.
// Its metadata keeps the panel's data, and each cell's the part of the panel it is (and its tab, in a notebook of every
// tab), for Open as Panel to make the same panel again (classicalNotebookPanel.ts).

import { localize } from '../../../../../nls.js';
import { decodeEntities } from '../../../../../platform/alertsMailbox/common/alertEmails.js';
import { IFileService } from '../../../../../platform/files/common/files.js';
import { IPathService } from '../../../../services/path/common/pathService.js';
import { customCopyOverlayUri, resolveCustomCopy } from '../common/customCopyFileSystem.js';
import { IModelInput, IModelNotebook, IScaffoldPanelData } from '../common/model.types.js';
import { IJupyterCell, IJupyterNotebook } from '../common/notebookPanel.js';
import { isPlutoNotebook, plutoNotebook } from '../common/plutoNotebook.js';
import { INotebookCellText, referencesText, withFormFields } from './timeArrowNotebook.js';

/** A Next Step the panel offers for the tab and inputs chosen: its group, its id, and its code as its box shows it. */
export interface IClassicalShownAction {
	readonly group: string;
	readonly id: string;
	readonly code: string;
}

/**
 * A tab of a Classical panel as the page would show it when chosen, for a notebook of every tab (Whole Panel): its id,
 * its Example Code as its box would show it (the user's version where there is one), the inputs' values then, and the
 * Next Steps it offers, each with its code.
 */
export interface IClassicalShownTab {
	readonly model: string;
	readonly code: string;
	readonly values: ReadonlyMap<string, string>;
	readonly actions: readonly IClassicalShownAction[];
}

/** The version of what Open as Notebook writes in a notebook's metadata, which Open as Panel reads. */
export const CLASSICAL_NOTEBOOK_FORMAT = 1;

/**
 * What Open as Notebook of a Classical panel writes in the notebook's metadata, under `pollis`, for Open as Panel to
 * make the same panel again: the panel's id, title and data, the tab it opens on and the Decision Table's first
 * heading, as the panel's [meta] gives them, the tab the page showed, whose Example Code the notebook has unless it has
 * every tab's (Whole Panel), and the parts of the panel
 * its cells were written with (`exported`), by which Open as Panel knows the cells deleted; and the values chosen in its
 * inputs (`values`), null for a field left empty, with which the panel opens again.
 */
export interface IClassicalNotebookMetadata {
	readonly format: number;
	readonly style: 'classical';
	readonly panel: string;
	readonly title: string;
	readonly defaultModel?: string;
	readonly decisionFirstColumn?: string;
	readonly tab: string;
	readonly exported: readonly string[];
	readonly values?: Readonly<Record<string, string | null>>;
	readonly data: IScaffoldPanelData;
}

/** The group of queries of Pollis's databases, Query in SQL, whose code runs in the duckdb> terminal and not in Julia. */
const SQL_GROUP = 'sql';

/** A text of the panel, which may hold HTML (`<code>`, `<strong>` and entities), as Markdown. */
function markdownOf(html: string): string {
	const marked = html
		.replace(/<code>(?<text>[\s\S]*?)<\/code>/gi, (_, text: string) => `\`${text}\``)
		.replace(/<(?:strong|b)>(?<text>[\s\S]*?)<\/(?:strong|b)>/gi, (_, text: string) => `**${text}**`)
		.replace(/<(?:em|i)>(?<text>[\s\S]*?)<\/(?:em|i)>/gi, (_, text: string) => `*${text}*`)
		.replace(/<\/?[a-z][^>]*>/gi, '');
	return decodeEntities(marked).trim();
}

/** The Key Points as a Markdown list, each its words in bold and its detail after a dash, or the introduction. */
function keyPointsText(data: IScaffoldPanelData): string {
	if (data.bullets?.length) {
		return data.bullets.map(bullet => bullet.detail?.trim() ? `- **${markdownOf(bullet.text)}** — ${markdownOf(bullet.detail)}` : `- ${markdownOf(bullet.text)}`).join('\n');
	}
	return data.intro ? markdownOf(data.intro) : '';
}

/** The headings of a panel's Decision Table and the texts above and below it, as its page shows them. */
interface IClassicalDecisionTable {
	readonly headers: readonly string[];
	readonly intro: string;
	readonly footnote: string;
}

/**
 * A Notebook tutorial of a panel's Learn More: its name and description, and its cells, as Jupyter has them, Pluto's
 * read as Jupyter's; none when it could not be read; or the link of one that is not bundled.
 */
interface INotebookTutorial {
	readonly name: string;
	readonly description: string;
	readonly cells?: readonly IJupyterCell[];
	readonly url?: string;
}

/** What the page shows beside the panel's data: the Decision Table's headings and texts, and the Notebook tutorials read. */
interface IClassicalPageParts {
	readonly decision?: IClassicalDecisionTable;
	readonly tutorials?: readonly INotebookTutorial[];
}

/** A cell of a Markdown table: its text on one line, a `|` in it escaped so as not to end the cell. */
function tableCell(text: string): string {
	return text.replace(/\s+/g, ' ').trim().replace(/\|/g, '\\|');
}

/** The Decision Table, under its heading: the text above it, then its rows, plain text, as a Markdown table. */
function decisionTableText(data: IScaffoldPanelData, decision: IClassicalDecisionTable): string {
	const rows = data.decisionRows ?? [];
	if (!rows.length) {
		return '';
	}
	const [first = '', second = '', third = ''] = decision.headers;
	const lines = [
		`| ${[first, second, third].map(tableCell).join(' | ')} |`,
		'| --- | --- | --- |',
		...rows.map(row => `| ${[row.task, row.context, row.purpose].map(tableCell).join(' | ')} |`),
	];
	const intro = markdownOf(decision.intro);
	const footnote = markdownOf(decision.footnote);
	return `## ${localize('classicalNotebook.decisionTable', "Decision Table")}\n\n${intro ? `${intro}\n\n` : ''}${lines.join('\n')}${footnote ? `\n\n${footnote}` : ''}`;
}

/** Powered by, as the panel shows it: each of its Julia packages with the link of its repository. */
function poweredByText(data: IScaffoldPanelData): string {
	const packages = data.packages.map(pkg => pkg.github ? `[${pkg.name}](${pkg.github})` : pkg.name);
	return packages.length ? localize('classicalNotebook.poweredBy', "Powered by: {0}", packages.join(', ')) : '';
}

/**
 * The Notebook tutorials of a panel's Learn More, read: the user's own version of each where there is one, else the
 * bundled one, of Pollis or of its toolbox; a Pluto notebook left out when the same tutorial is there in Jupyter, and
 * one not written yet left out.
 */
export async function readNotebookTutorials(data: IScaffoldPanelData, fileService: IFileService, pathService: IPathService): Promise<INotebookTutorial[]> {
	const seen = new Set<string>();
	const all = [...data.notebooks, ...data.notebookSections.flatMap(section => section.notebooks)].filter(notebook => {
		const key = notebook.bundled ? notebook.file : notebook.url;
		if (seen.has(key)) {
			return false;
		}
		seen.add(key);
		return true;
	});
	const twinned = (notebook: IModelNotebook) => notebook.bundled && notebook.file.endsWith('.jl') && seen.has(notebook.file.replace(/\.jl$/, '.ipynb'));
	const read = await Promise.all(all.filter(notebook => !twinned(notebook)).map(async (notebook): Promise<INotebookTutorial> => {
		const about = { name: notebook.name, description: notebook.description };
		if (!notebook.bundled) {
			return { ...about, url: notebook.url };
		}
		try {
			const uri = await resolveCustomCopy(fileService, pathService, 'notebook', customCopyOverlayUri('notebook', notebook.file));
			if (!uri) {
				return about;
			}
			const text = (await fileService.readFile(uri)).value.toString();
			if (!notebook.file.endsWith('.jl')) {
				return { ...about, cells: (JSON.parse(text) as IJupyterNotebook).cells ?? [] };
			}
			return { ...about, cells: isPlutoNotebook(text) ? plutoNotebook(text).notebook.cells ?? [] : [{ cell_type: 'code', source: text }] };
		} catch {
			return about;
		}
	}));
	return read.filter(tutorial => !isUnwritten(tutorial));
}

/** A tutorial bundled before it was written: no code, and its text says it is not written yet. */
function isUnwritten(tutorial: INotebookTutorial): boolean {
	const cells = tutorial.cells ?? [];
	return cells.length > 0 && cells.every(cell => cell.cell_type !== 'code') && cells.some(cell => /\bNot written yet\b/.test(typeof cell.source === 'string' ? cell.source : (cell.source ?? []).join('')));
}

/** Markdown with its headings `levels` down, at most to the sixth; a `#` inside a fenced block of code is not a heading. */
function demoted(markdown: string, levels: number): string {
	let fenced = false;
	return markdown.split('\n').map(line => {
		if (/^\s*(?:```|~~~)/.test(line)) {
			fenced = !fenced;
			return line;
		}
		const heading = fenced ? null : /^(?<hashes>#{1,6})(?<rest>\s.*)$/.exec(line);
		return heading?.groups ? `${'#'.repeat(Math.min(6, heading.groups.hashes.length + levels))}${heading.groups.rest}` : line;
	}).join('\n');
}

/** The Notebook tutorials, under their heading: each under its name and description, its cells after, its headings three levels down. */
function tutorialCells(tutorials: readonly INotebookTutorial[]): INotebookCellText[] {
	if (!tutorials.length) {
		return [];
	}
	const cells: INotebookCellText[] = [{ kind: 'markdown', source: `## ${localize('classicalNotebook.tutorials', "Notebook Tutorials")}`, part: 'LearnMore.NotebookTutorials' }];
	tutorials.forEach((tutorial, index) => {
		const part = `LearnMore.NotebookTutorials.Card${String(index + 1).padStart(2, '0')}`;
		const about = tutorial.description ? `\n\n*${tutorial.description}*` : '';
		if (tutorial.url) {
			cells.push({ kind: 'markdown', source: `### [${tutorial.name}](${tutorial.url})${about}`, part });
			return;
		}
		if (!tutorial.cells) {
			cells.push({ kind: 'markdown', source: `### ${tutorial.name}${about}\n\n${localize('classicalNotebook.tutorialUnread', "This tutorial could not be read.")}`, part });
			return;
		}
		cells.push({ kind: 'markdown', source: `### ${tutorial.name}${about}`, part });
		for (const cell of tutorial.cells) {
			const source = (typeof cell.source === 'string' ? cell.source : (cell.source ?? []).join('')).trimEnd();
			if (!source.trim()) {
				continue;
			}
			if (cell.cell_type === 'markdown') {
				cells.push({ kind: 'markdown', source: demoted(source, 3), part });
			} else if (cell.cell_type === 'code') {
				cells.push({ kind: 'code', source, part });
			}
		}
	});
	return cells;
}

/** The name of a tab: its label, the name of a tab the user added (`+name`), or its id with a capital, as the panel shows it. */
function tabLabel(data: IScaffoldPanelData, model: string): string {
	if (model.startsWith('+')) {
		return model.slice(1);
	}
	return data.models?.find(tab => tab.id === model)?.label ?? (model.charAt(0).toUpperCase() + model.slice(1));
}

/**
 * The Next Steps `actions` of a panel as cells, by group in the panel's order: a heading for each group, and under it
 * each Next Step with its description, then its code with the inputs' Colab form fields; a query of Query in SQL stays
 * in the text as a block of SQL. The groups' headings are of `level` (`##`), the steps' one below; in a notebook of
 * every tab, each cell is labelled with its `tab`.
 */
export function nextStepsCells(data: IScaffoldPanelData, actions: readonly IClassicalShownAction[], inputs: ReadonlyMap<string, IModelInput>, values: ReadonlyMap<string, string>, level = 2, tab?: string): INotebookCellText[] {
	const cells: INotebookCellText[] = [];
	const under = tab ? { tab } : {};
	for (const group of data.actionGroups ?? []) {
		const shown = group.actions.flatMap(action => {
			const found = actions.find(item => item.group === group.id && item.id === action.id);
			return found && found.code.trim() ? [{ action, code: found.code }] : [];
		});
		if (!shown.length) {
			continue;
		}
		cells.push({ kind: 'markdown', source: `${'#'.repeat(level)} ${group.label}`, part: `NextSteps.${group.id}`, ...under });
		for (const { action, code: actionCode } of shown) {
			const desc = markdownOf(action.desc);
			const text = `${'#'.repeat(level + 1)} ${action.label}${desc ? `\n\n${desc}` : ''}`;
			const part = `NextSteps.${group.id}.${action.id}`;
			if (group.id === SQL_GROUP) {
				// A query, which runs in the duckdb> terminal, stays in the text
				cells.push({ kind: 'markdown', source: `${text}\n\n\`\`\`sql\n${actionCode.trim()}\n\`\`\``, part, ...under });
			} else {
				cells.push({ kind: 'markdown', source: text, part, ...under });
				cells.push({ kind: 'code', source: withFormFields(action.code, actionCode, inputs, values).trim(), part, ...under });
			}
		}
	}
	return cells;
}

/** The opening cells of a Classical panel's notebook: its title, Powered by and Key Points, its Decision Table, and `packageCheck`. */
function openingCells(title: string, data: IScaffoldPanelData, packageCheck: string, page: IClassicalPageParts): INotebookCellText[] {
	const opening = [`# ${title}`, poweredByText(data), keyPointsText(data)].filter(part => part);
	const cells: INotebookCellText[] = [{ kind: 'markdown', source: opening.join('\n\n'), part: 'KeyPoints' }];
	const decisionTable = decisionTableText(data, page.decision ?? { headers: [], intro: '', footnote: '' });
	if (decisionTable) {
		cells.push({ kind: 'markdown', source: decisionTable, part: 'DecisionTable' });
	}
	if (packageCheck.trim()) {
		cells.push({ kind: 'code', source: packageCheck.trim(), part: 'PackageCheck' });
	}
	return cells;
}

/** The closing cells of a Classical panel's notebook: the Notebook tutorials read (`page.tutorials`), then its references. */
function closingCells(data: IScaffoldPanelData, page: IClassicalPageParts): INotebookCellText[] {
	const cells = tutorialCells(page.tutorials ?? []);
	const references = referencesText(data);
	if (references) {
		cells.push({ kind: 'markdown', source: references, part: 'LearnMore.ExploreReferences' });
	}
	return cells;
}

/**
 * The Example Code of the tab `model`, under its heading (with the name of its tab when the panel has several, or
 * `named`): `code`, each line that gives a variable an input's value with its Colab form field and the input's tooltip.
 */
function exampleCodeCells(data: IScaffoldPanelData, model: string, code: string, inputs: ReadonlyMap<string, IModelInput>, values: ReadonlyMap<string, string>, named: boolean): INotebookCellText[] {
	const tabs = data.models?.length || (data.codeBranches ?? []).filter(branch => branch.model !== '*').length;
	const heading = named || tabs > 1 || model.startsWith('+')
		? localize('classicalNotebook.exampleOf', "Example Code: {0}", tabLabel(data, model))
		: localize('classicalNotebook.example', "Example Code");
	const codeTitle = data.models?.find(tab => tab.id === model)?.codeTitle;
	const part = `ExampleCode.${model}`;
	const cells: INotebookCellText[] = [{ kind: 'markdown', source: codeTitle ? `## ${heading}\n\n${markdownOf(codeTitle)}` : `## ${heading}`, part }];
	if (code.trim()) {
		// A tab the user added has no code in the panel's TOML, so no line of it reads an input
		const branches = data.codeBranches ?? [];
		const template = model.startsWith('+') ? '' : (branches.find(branch => branch.model === model) ?? branches.find(branch => branch.model === '*'))?.code ?? '';
		cells.push({ kind: 'code', source: withFormFields(template, code, inputs, values).trim(), part });
	}
	return cells;
}

/**
 * The cells of the notebook of the Classical panel `title` with the tab `model` chosen: its Powered by and Key Points,
 * its Decision Table, under the headings and with the texts of the page (`page.decision`), `packageCheck` (the code
 * that installs the panel's packages, or empty), the tab's Example Code `code`, the Next Steps `actions` in the
 * panel's order, each line that gives a variable an input's value with its Colab form field (`#@param`) and, above
 * it, the input's tooltip, then the Notebook tutorials read (`page.tutorials`), and its references.
 */
export function classicalNotebookCells(title: string, data: IScaffoldPanelData, model: string, code: string, actions: readonly IClassicalShownAction[], packageCheck: string, values: ReadonlyMap<string, string> = new Map(), page: IClassicalPageParts = {}): INotebookCellText[] {
	const inputs = new Map((data.inputs ?? []).map(input => [input.id, input]));
	return [
		...openingCells(title, data, packageCheck, page),
		...exampleCodeCells(data, model, code, inputs, values, false),
		...nextStepsCells(data, actions, inputs, values),
		...closingCells(data, page),
	];
}

/**
 * The cells of the notebook of every tab of the Classical panel `title` (Whole Panel): its opening cells, as for one
 * tab, then each tab of `tabs` in the panel's order, its Example Code under `## Example Code: <tab>`, with the inputs'
 * values it would have, and the Next Steps it offers under it, a level down (`###` for a group, `####` for a step),
 * each cell of them labelled with its tab; then the Notebook tutorials and the references, once.
 */
export function classicalPanelNotebookCells(title: string, data: IScaffoldPanelData, tabs: readonly IClassicalShownTab[], packageCheck: string, page: IClassicalPageParts = {}): INotebookCellText[] {
	const inputs = new Map((data.inputs ?? []).map(input => [input.id, input]));
	return [
		...openingCells(title, data, packageCheck, page),
		...tabs.flatMap(tab => [
			...exampleCodeCells(data, tab.model, tab.code, inputs, tab.values, true),
			...nextStepsCells(data, tab.actions, inputs, tab.values, 3, tab.model),
		]),
		...closingCells(data, page),
	];
}
