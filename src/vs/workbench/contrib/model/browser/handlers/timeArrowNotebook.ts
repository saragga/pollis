/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Open as Notebook of a Time Arrow panel: the steps and sub-steps the page shows, in its order, each as a Markdown cell
// with its number, title and text, followed by a cell of its code as its box shows it, with the inputs chosen and the
// user's own version where there is one; the panel's title and introduction first, its references last.

import { localize } from '../../../../../nls.js';
import { IModelStep, IScaffoldPanelData } from '../common/model.types.js';
import { substepNumbers } from '../webviews/stepsFlowchart.js';

/** A cell of the notebook. */
export interface INotebookCellText {
	readonly kind: 'markdown' | 'code';
	readonly source: string;
}

/** A step or sub-step the page shows: the id of its pane, and its code as its box shows it, or null when it has none. */
export interface ITimeArrowShownStep {
	readonly pane: string;
	readonly code: string | null;
}

/** A step or sub-step by the id of its pane: its number, as the page shows it, and whether it is a sub-step. */
interface IPaneStep {
	readonly step: IModelStep;
	readonly label: string;
	readonly substep: boolean;
}

/** The steps and sub-steps of the panel by the ids of their panes: step-1, step-2... and, of a sub-step, step-<step's id>-<its id>. */
function paneSteps(steps: readonly IModelStep[]): Map<string, IPaneStep> {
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

/** The text of a step as Markdown: its introduction with its citation, whether it may be skipped, its dataset, sections and buttons. */
function stepText(step: IModelStep): string {
	const parts: string[] = [];
	const paragraphs = step.intro.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
	if (step.citation && paragraphs.length) {
		const cited = step.citation.url ? `[${step.citation.text}](${step.citation.url})` : step.citation.text;
		const last = paragraphs[paragraphs.length - 1];
		paragraphs[paragraphs.length - 1] = last.endsWith('.') ? `${last.slice(0, -1)} ${cited}.` : `${last} ${cited}`;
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

/** The panel's references as a Markdown list, under their heading, or nothing when it has none. */
function referencesText(data: IScaffoldPanelData): string {
	const items = data.references.flatMap(reference => {
		if ('separator' in reference) {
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
 * the panel's packages, or empty), the steps and sub-steps `shown` in the page's order, each with its code, then its
 * references. The heading of a part of the steps comes before its first step shown.
 */
export function timeArrowNotebookCells(title: string, data: IScaffoldPanelData, shown: readonly ITimeArrowShownStep[], packageCheck: string): INotebookCellText[] {
	const steps = data.steps ?? [];
	const panes = paneSteps(steps);
	const hasParts = steps.some(step => step.part);
	const cells: INotebookCellText[] = [{ kind: 'markdown', source: data.intro ? `# ${title}\n\n${data.intro}` : `# ${title}` }];
	if (packageCheck.trim()) {
		cells.push({ kind: 'code', source: packageCheck.trim() });
	}
	for (const { pane, code } of shown) {
		const found = panes.get(pane);
		if (!found) {
			continue;
		}
		const { step, label, substep } = found;
		const level = (hasParts ? 3 : 2) + (substep ? 1 : 0);
		const heading = `${'#'.repeat(level)} ${localize('timeArrowNotebook.step', "Step {0}: {1}", label, step.title)}`;
		const part = !substep && step.part ? `## ${step.part}\n\n` : '';
		const text = stepText(step);
		cells.push({ kind: 'markdown', source: `${part}${heading}${text ? `\n\n${text}` : ''}` });
		if (code?.trim()) {
			cells.push({ kind: 'code', source: code.trim() });
		}
	}
	const references = referencesText(data);
	if (references) {
		cells.push({ kind: 'markdown', source: references });
	}
	return cells;
}
