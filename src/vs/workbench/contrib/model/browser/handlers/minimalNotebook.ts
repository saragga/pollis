/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Open as Notebook of a Minimal panel whose rows have code: its title and introduction, the code that installs its
// packages, then each row the search leaves, in the table's order, under a heading of its own with the line under its
// title, its description and its values in the columns, followed by its code, or by each of its steps and sub-steps
// with their text and code, as their boxes show them; the panel's Next Steps and references last. Its headings are
// those Import a Notebook as a Panel reads: the rows become steps, their steps sub-steps.

import { localize } from '../../../../../nls.js';
import { IModelRow, IModelStep, IScaffoldPanelData } from '../common/model.types.js';
import { substepNumbers } from '../webviews/stepsFlowchart.js';
import { IClassicalShownAction, nextStepsCells } from './classicalNotebook.js';
import { INotebookCellText, referencesText, stepText, withFormFields } from './timeArrowNotebook.js';

/** A code box of a row the page shows: its key, and its code as the box shows it, or the user's version. */
export interface IMinimalShownCode {
	readonly key: string;
	readonly code: string;
}

/** A row the search leaves on the page: its id, and the code boxes of its code or of its steps, in their order. */
export interface IMinimalShownRow {
	readonly row: string;
	readonly code: readonly IMinimalShownCode[];
}

/** A step or sub-step of a row by the key of its code box: the step, its number as the page shows it, and whether it is a sub-step. */
interface IRowStep {
	readonly step: IModelStep;
	readonly label: string;
	readonly substep: boolean;
}

/** The steps and sub-steps of a row by the keys of their code boxes, as the panel names them. */
function rowSteps(row: IModelRow): Map<string, IRowStep> {
	const steps = new Map<string, IRowStep>();
	row.steps.forEach((step, index) => {
		const key = `row-${row.id}-step-${step.id}`;
		steps.set(key, { step, label: String(index + 1), substep: false });
		const numbers = substepNumbers(step.substeps ?? []);
		(step.substeps ?? []).forEach((substep, subIndex) => {
			steps.set(`${key}-${substep.id}`, { step: substep, label: `${index + 1}.${numbers[subIndex]}`, substep: true });
		});
	});
	return steps;
}

/** The text of a row: the line under its title in italics, its description, and its values in the panel's columns as a list. */
function rowText(data: IScaffoldPanelData, row: IModelRow): string {
	const parts: string[] = [];
	if (row.subtitle) {
		parts.push(`*${row.subtitle}*`);
	}
	if (row.description) {
		parts.push(row.description);
	}
	const values = (data.columns ?? []).flatMap((column, index) => row.cells[index]?.trim() ? [`- **${column.label}:** ${row.cells[index].trim()}`] : []);
	if (values.length) {
		parts.push(values.join('\n'));
	}
	return parts.join('\n\n');
}

/**
 * The cells of the notebook of the Minimal panel `title`: its introduction, `packageCheck` (the code that installs the
 * panel's packages, or empty), the rows `shown` with their code, the inputs' Colab form fields written on the lines
 * that read their `values`, the Next Steps `actions`, then its references.
 */
export function minimalNotebookCells(title: string, data: IScaffoldPanelData, shown: readonly IMinimalShownRow[], actions: readonly IClassicalShownAction[], packageCheck: string, values: ReadonlyMap<string, string> = new Map()): INotebookCellText[] {
	const rows = new Map((data.rows ?? []).map(row => [row.id, row]));
	const inputs = new Map((data.rows ?? []).flatMap(row => row.steps.flatMap(step => [step, ...(step.substeps ?? [])])).flatMap(step => step.inputs).map(input => [input.id, input]));
	const cells: INotebookCellText[] = [{ kind: 'markdown', source: data.intro ? `# ${title}\n\n${data.intro}` : `# ${title}` }];
	if (packageCheck.trim()) {
		cells.push({ kind: 'code', source: packageCheck.trim() });
	}
	for (const { row: id, code } of shown) {
		const row = rows.get(id);
		if (!row) {
			continue;
		}
		const text = rowText(data, row);
		cells.push({ kind: 'markdown', source: `## ${row.title}${text ? `\n\n${text}` : ''}` });
		if (!row.steps.length) {
			// A row's code, under its title
			const own = code.find(box => box.key === `row-${row.id}`);
			if (own?.code.trim()) {
				cells.push({ kind: 'code', source: withFormFields(row.code, own.code, inputs, values).trim() });
			}
			continue;
		}
		// A row's steps, each a sub-step of the row's step, as Import a Notebook as a Panel reads them: those whose code
		// box the page shows, and those without code; a step whose box its conditions hide is left out
		for (const [key, found] of rowSteps(row)) {
			const box = code.find(item => item.key === key);
			if (!box && found.step.code.trim()) {
				continue;
			}
			const heading = `${found.substep ? '####' : '###'} ${localize('minimalNotebook.step', "Step {0}: {1}", found.label, found.step.title)}`;
			const stepBody = stepText(found.step);
			cells.push({ kind: 'markdown', source: `${heading}${stepBody ? `\n\n${stepBody}` : ''}` });
			if (box?.code.trim()) {
				cells.push({ kind: 'code', source: withFormFields(found.step.code, box.code, inputs, values).trim() });
			}
		}
	}
	cells.push(...nextStepsCells(data, actions, inputs, values));
	const references = referencesText(data);
	if (references) {
		cells.push({ kind: 'markdown', source: references });
	}
	return cells;
}
