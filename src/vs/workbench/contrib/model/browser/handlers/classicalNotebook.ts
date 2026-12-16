/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Open as Notebook of a Classical panel: its title and Key Points, the code that installs its packages, the Example Code
// of the tab chosen as its box shows it, with the inputs chosen and the user's own version where there is one, then
// the Next Steps the tab and the inputs offer, a heading for each group and for each step, with its code; the panel's
// references last. Its headings are those Import a Notebook as a Panel reads: the groups become steps, their Next
// Steps sub-steps.

import { localize } from '../../../../../nls.js';
import { decodeEntities } from '../../../../../platform/alertsMailbox/common/alertEmails.js';
import { IModelInput, IScaffoldPanelData } from '../common/model.types.js';
import { INotebookCellText, referencesText, withFormFields } from './timeArrowNotebook.js';

/** A Next Step the panel offers for the tab and inputs chosen: its group, its id, and its code as its box shows it. */
export interface IClassicalShownAction {
	readonly group: string;
	readonly id: string;
	readonly code: string;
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
 * in the text as a block of SQL.
 */
export function nextStepsCells(data: IScaffoldPanelData, actions: readonly IClassicalShownAction[], inputs: ReadonlyMap<string, IModelInput>, values: ReadonlyMap<string, string>): INotebookCellText[] {
	const cells: INotebookCellText[] = [];
	for (const group of data.actionGroups ?? []) {
		const shown = group.actions.flatMap(action => {
			const found = actions.find(item => item.group === group.id && item.id === action.id);
			return found && found.code.trim() ? [{ action, code: found.code }] : [];
		});
		if (!shown.length) {
			continue;
		}
		cells.push({ kind: 'markdown', source: `## ${group.label}` });
		for (const { action, code: actionCode } of shown) {
			const desc = markdownOf(action.desc);
			const text = `### ${action.label}${desc ? `\n\n${desc}` : ''}`;
			if (group.id === SQL_GROUP) {
				// A query, which runs in the duckdb> terminal, stays in the text
				cells.push({ kind: 'markdown', source: `${text}\n\n\`\`\`sql\n${actionCode.trim()}\n\`\`\`` });
			} else {
				cells.push({ kind: 'markdown', source: text });
				cells.push({ kind: 'code', source: withFormFields(action.code, actionCode, inputs, values).trim() });
			}
		}
	}
	return cells;
}

/**
 * The cells of the notebook of the Classical panel `title` with the tab `model` chosen: its Key Points, `packageCheck`
 * (the code that installs the panel's packages, or empty), the tab's Example Code `code`, the Next Steps `actions` in
 * the panel's order, each line that gives a variable an input's value with its Colab form field (`#@param`), then its
 * references.
 */
export function classicalNotebookCells(title: string, data: IScaffoldPanelData, model: string, code: string, actions: readonly IClassicalShownAction[], packageCheck: string, values: ReadonlyMap<string, string> = new Map()): INotebookCellText[] {
	const inputs = new Map((data.inputs ?? []).map(input => [input.id, input]));
	const keyPoints = keyPointsText(data);
	const cells: INotebookCellText[] = [{ kind: 'markdown', source: keyPoints ? `# ${title}\n\n${keyPoints}` : `# ${title}` }];
	if (packageCheck.trim()) {
		cells.push({ kind: 'code', source: packageCheck.trim() });
	}
	// The Example Code, under the name of its tab when the panel has several
	const tabs = data.models?.length || (data.codeBranches ?? []).filter(branch => branch.model !== '*').length;
	const heading = tabs > 1 || model.startsWith('+')
		? localize('classicalNotebook.exampleOf', "Example Code: {0}", tabLabel(data, model))
		: localize('classicalNotebook.example', "Example Code");
	const codeTitle = data.models?.find(tab => tab.id === model)?.codeTitle;
	cells.push({ kind: 'markdown', source: codeTitle ? `## ${heading}\n\n${markdownOf(codeTitle)}` : `## ${heading}` });
	if (code.trim()) {
		// A tab the user added has no code in the panel's TOML, so no line of it reads an input
		const branches = data.codeBranches ?? [];
		const template = model.startsWith('+') ? '' : (branches.find(branch => branch.model === model) ?? branches.find(branch => branch.model === '*'))?.code ?? '';
		cells.push({ kind: 'code', source: withFormFields(template, code, inputs, values).trim() });
	}
	cells.push(...nextStepsCells(data, actions, inputs, values));
	const references = referencesText(data);
	if (references) {
		cells.push({ kind: 'markdown', source: references });
	}
	return cells;
}
