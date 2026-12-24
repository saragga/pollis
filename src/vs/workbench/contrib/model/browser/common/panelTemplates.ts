/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The templates a notebook from elsewhere is made into a panel in, as Compose > New Panels > Panel Templates lists them
// (panelTemplatesPage.ts): what each makes of the notebook, and the function that makes it. A template gives the
// structure of a panel. A new one is an entry of panelTemplates and its picture in compose/browser/media/panelTemplates.

import { localize } from '../../../../../nls.js';
import { IJupyterNotebook, INotebookPanel, notebookToPanel } from './notebookPanel.js';
import { wildNotebookPanel } from './wildNotebook.js';

/**
 * What a notebook gives besides its cells: the packages of a Pluto notebook's environment, the labels of its widgets,
 * what reading it left out, and the links of the packages the General registry has.
 */
export interface INotebookSource {
	readonly packages?: readonly string[];
	readonly labels?: ReadonlyMap<string, string>;
	readonly notes?: readonly string[];
	readonly registry?: ReadonlyMap<string, string>;
}

/** A template of panels made from notebooks. */
export interface IPanelTemplate {
	readonly id: string;
	readonly name: string;
	/** The file of its picture, in compose/browser/media/panelTemplates. */
	readonly picture: string;
	/** The style of the scaffold its panels have. */
	readonly style: string;
	/** What the notebook's headings become. */
	readonly headings: string;
	/** What its text becomes. */
	readonly text: string;
	/** The notebooks it suits. */
	readonly suits: string;
	/** What becomes of each part of a notebook, for the details of its row. */
	readonly parts: readonly { readonly label: string; readonly text: string }[];
	/** The panel of `notebook`, named `fileName`, in this template. */
	readonly make: (notebook: IJupyterNotebook, fileName: string, from: INotebookSource) => INotebookPanel;
}

/** The templates, in the order the page lists them. */
export function panelTemplates(): readonly IPanelTemplate[] {
	const title = localize('panelTemplates.title', "Title");
	const headings = localize('panelTemplates.headings', "Headings");
	const text = localize('panelTemplates.text', "Text");
	const code = localize('panelTemplates.code', "Code");
	// What every template does alike
	const shared = [
		{ label: localize('panelTemplates.widgets', "Widgets"), text: localize('panelTemplates.widgetsText', "Pluto's @bind widgets and Google Colab's form fields become inputs of the panel, beside the code that uses them") },
		{ label: localize('panelTemplates.packages', "Packages"), text: localize('panelTemplates.packagesText', "The packages the code loads are the panel's, listed in Powered by with their repositories") },
		{ label: localize('panelTemplates.references', "References"), text: localize('panelTemplates.referencesText', "The works listed under a heading References are the panel's references, in Learn More") },
		{ label: localize('panelTemplates.leftOut', "Left Out"), text: localize('panelTemplates.leftOutText', "The outputs saved in the notebook, which its code makes again, and lines of IPython magics and shell commands") },
	];
	return [
		{
			id: 'standardWild',
			name: localize('panelTemplates.standardWild', "Standard Wild"),
			picture: 'standardWild.svg',
			style: localize('panelTemplates.wildStyle', "Wild"),
			headings: localize('panelTemplates.wildHeadings', "Sections, groups with a blue icon, and cards, each opened and closed by its title"),
			text: localize('panelTemplates.wildText', "As the notebook shows it, with its formulas, tables, images and links"),
			suits: localize('panelTemplates.wildSuits', "A lesson or an article, whose text matters as much as its code"),
			parts: [
				{ label: title, text: localize('panelTemplates.wildTitleText', "The first heading is the panel's title, and the text under it the introduction") },
				{ label: headings, text: localize('panelTemplates.wildHeadingsText', "The headings of the first level below the title are sections, those of the next level groups, and those of the level after that cards; deeper headings stay in the text") },
				{ label: text, text: localize('panelTemplates.wildTextText', "Its Markdown as the notebook shows it, its formulas typeset") },
				{ label: code, text: localize('panelTemplates.wildCodeText', "Each code cell is a code box, in its place between the texts; it runs after the code before it that has not run") },
				...shared,
			],
			make: wildNotebookPanel,
		},
		{
			id: 'timeArrow',
			name: localize('panelTemplates.timeArrow', "Time Arrow"),
			picture: 'timeArrow.svg',
			style: localize('panelTemplates.timeArrow', "Time Arrow"),
			headings: localize('panelTemplates.timeArrowHeadings', "Numbered steps and sub-steps, in parts"),
			text: localize('panelTemplates.timeArrowText', "Plain paragraphs above the code of their step, names in backticks in yellow"),
			suits: localize('panelTemplates.timeArrowSuits', "A procedure, followed from its first step to its last"),
			parts: [
				{ label: title, text: localize('panelTemplates.timeArrowTitleText', "The first heading is the panel's title, and the text under it the introduction") },
				{ label: headings, text: localize('panelTemplates.timeArrowHeadingsText', "The headings of the first level below the title are steps, and those of the next level sub-steps; headings of the title's own level are parts; deeper headings stay in the text. Without headings after the title, each code cell is a step") },
				{ label: text, text: localize('panelTemplates.timeArrowTextText', "Plain text: formulas stay in LaTeX, links keep their text alone, and images are left out") },
				{ label: code, text: localize('panelTemplates.timeArrowCodeText', "The code cells of a step are joined in its code box, which runs after the steps before it that have not run") },
				...shared,
			],
			make: notebookToPanel,
		},
	];
}
