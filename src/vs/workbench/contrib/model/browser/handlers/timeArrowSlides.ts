/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Open as Slides of a Time Arrow panel: the deck that PollisReports.panel_slides (Compose > Reports) sets as beamer
// slides in a style of PollisTeX: the panel's title and introduction, the steps and sub-steps the page shows, in its
// order, each with its text and its code as its box shows it, then the Next Steps the page offers, Learn More (its
// wikis, notebooks and questions) and its references.

import { hasKey } from '../../../../../base/common/types.js';
import { localize } from '../../../../../nls.js';
import { IModelPaper, IScaffoldPanelData } from '../common/model.types.js';
import { ITimeArrowShownStep, paneSteps, stepText } from './timeArrowNotebook.js';

/** The command of Compose > Reports that makes the slides of a deck, which it is given: Open as Slides runs it. */
export const MAKE_PANEL_SLIDES_COMMAND_ID = 'pollis.reports.panelSlides';

/** A Next Step the page offers: its group's id and its own. */
export interface ITimeArrowShownAction {
	readonly group: string;
	readonly id: string;
}

/** A step or sub-step on the slides. */
export interface ISlidesStep {
	/** Its number as the page shows it, 1 or 1.2. */
	readonly number: string;
	/** The line above its title: Step 1.2. */
	readonly label: string;
	readonly title: string;
	/** The part of the steps it opens, if it opens one. */
	readonly part: string | null;
	readonly substep: boolean;
	/** Its text, as Markdown. */
	readonly text: string;
	/** Its code as its box shows it, or null when it has none. */
	readonly code: string | null;
	/** Its text as the panel has it, when `text` is the model's shorter one, or when the model's failed a check. */
	readonly full?: string;
	/** The model that wrote the shorter text, or whose shorter text failed a check. */
	readonly shortenedBy?: string;
	/** Why the step keeps its full text: the check the model's shorter text failed. */
	readonly kept?: string;
}

/** A Next Step, a wiki or a notebook on the slides: its name and what it says of itself, as Markdown. */
interface ISlidesEntry {
	readonly name: string;
	readonly description: string;
}

/** A reference that pollis.bib does not have, by its key: what the panel says of it. */
interface ISlidesReference {
	readonly authors: string;
	readonly title: string;
	readonly year: string;
	readonly journal: string;
	readonly doi: string;
	readonly url: string;
}

/** The deck of a Time Arrow panel, as PollisReports.panel_slides reads it from deck.json. */
export interface ITimeArrowDeck {
	readonly title: string;
	/** The style of PollisTeX and the citation style, which the user chooses after the deck is made. */
	readonly style: string;
	readonly citations: string;
	readonly intro: string;
	/** The introduction as the panel has it, when `intro` is the model's shorter one. */
	readonly fullIntro?: string;
	/** The model that shortened the text of the steps, if one did: its value, and its name as the user chose it. */
	readonly shortenedBy?: string;
	readonly shortenedWith?: string;
	/** The headings of the slides, in the language of Pollis. */
	readonly headings: Record<'overview' | 'code' | 'nextSteps' | 'learnMore' | 'wikis' | 'notebooks' | 'questions' | 'references', string>;
	readonly steps: readonly ISlidesStep[];
	readonly nextSteps: { readonly label: string; readonly actions: { readonly label: string; readonly description: string }[] }[];
	readonly wikis: ISlidesEntry[];
	readonly notebooks: ISlidesEntry[];
	readonly questions: { readonly question: string; readonly answer: string }[];
	readonly references: { readonly keys: string[]; readonly others: ISlidesReference[] };
}

/**
 * The deck of the Time Arrow panel `title`: its introduction, the steps and sub-steps `shown` in the page's order, each
 * with its code as its box shows it, the Next Steps `actions` the page offers, by their groups, its Learn More and its
 * references. A part of the steps opens before the first of its steps shown; a card that opens another panel is a
 * Next Step as any other.
 */
export function timeArrowSlidesDeck(title: string, data: IScaffoldPanelData, shown: readonly ITimeArrowShownStep[], actions: readonly ITimeArrowShownAction[]): ITimeArrowDeck {
	const panes = paneSteps(data.steps ?? []);
	const steps: ISlidesStep[] = [];
	for (const { pane, code } of shown) {
		const found = panes.get(pane);
		if (!found) {
			continue;
		}
		const { step, label, substep } = found;
		steps.push({
			number: label,
			label: localize('timeArrowSlides.step', "Step {0}", label),
			title: step.title,
			part: !substep && step.part ? step.part : null,
			substep,
			text: stepText(step),
			code: code?.trim() ? code : null,
		});
	}
	const offered = new Set(actions.map(action => `${action.group}\u0000${action.id}`));
	const nextSteps = (data.actionGroups ?? []).map(group => ({
		label: group.label,
		actions: group.actions.filter(action => offered.has(`${group.id}\u0000${action.id}`)).map(action => ({ label: action.label, description: action.desc })),
	})).filter(group => group.actions.length);
	const papers = data.references.filter((reference): reference is IModelPaper => !('separator' in reference));
	return {
		title,
		style: 'pollis',
		citations: 'pollis',
		intro: data.intro ?? '',
		headings: {
			overview: localize('timeArrowSlides.overview', "Overview"),
			code: localize('timeArrowSlides.code', "Code"),
			nextSteps: localize('timeArrowSlides.nextSteps', "Next Steps"),
			learnMore: localize('timeArrowSlides.learnMore', "Learn More"),
			wikis: localize('timeArrowSlides.wikis', "Wikis"),
			notebooks: localize('timeArrowSlides.notebooks', "Notebooks"),
			questions: localize('timeArrowSlides.questions', "Questions"),
			references: localize('timeArrowSlides.references', "References"),
		},
		steps,
		nextSteps,
		wikis: data.wikis.flatMap(wiki => hasKey(wiki, { separator: true }) ? [] : [{ name: wiki.name, description: wiki.description ?? '' }]),
		notebooks: [...data.notebooks, ...data.notebookSections.flatMap(section => section.notebooks)].map(notebook => ({ name: notebook.name, description: notebook.description })),
		questions: (data.faq ?? []).filter(item => !item.hidden).map(item => ({ question: item.question, answer: item.answer })),
		references: {
			keys: papers.flatMap(paper => paper.key ? [paper.key] : []),
			others: papers.filter(paper => !paper.key).map(paper => ({
				authors: paper.authors,
				title: paper.title,
				year: String(paper.year),
				journal: paper.journal ?? '',
				doi: paper.doi ?? '',
				url: paper.url ?? '',
			})),
		},
	};
}
