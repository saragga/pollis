/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The templates a notebook from elsewhere is made into a panel in, as Compose > New Panels > Panel Templates lists them
// (panelTemplatesPage.ts): what each makes of the notebook, and the function that makes it. A template gives the
// structure of a panel. A new one is an entry of panelTemplates and its picture in compose/browser/media/panelTemplates.
// The user's own, each a file of the Pollis Cabinet, are made from these (ownTemplates.ts).

import { localize } from '../../../../../nls.js';
import { IJupyterNotebook, INotebookPanel, notebookToPanel } from './notebookPanel.js';
import type { IOwnTemplate } from './ownTemplates.js';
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
	/** Its picture: a file in compose/browser/media/panelTemplates, or, of a template of the user's, the SVG itself. */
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
	readonly parts: readonly { readonly id: string; readonly label: string; readonly text: string }[];
	/** What the user chose for it, when it is a template of the user's. */
	readonly own?: IOwnTemplate;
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
		{ id: 'languages', label: localize('panelTemplates.languages', "Languages"), text: localize('panelTemplates.languagesText', "Julia code runs in the Julia REPL, and SQL in the DuckDB REPL; code in R, Python, Rust, C, C++ or JavaScript is kept as it is written, to copy, or to open in a file or a notebook of its language") },
		{ id: 'widgets', label: localize('panelTemplates.widgets', "Widgets"), text: localize('panelTemplates.widgetsText', "Pluto's @bind widgets and Google Colab's form fields become inputs of the panel, beside the code that uses them") },
		{ id: 'packages', label: localize('panelTemplates.packages', "Packages"), text: localize('panelTemplates.packagesText', "The packages the Julia code loads are the panel's, listed in Powered by with their repositories, beside DuckDB when the notebook has SQL") },
		{ id: 'references', label: localize('panelTemplates.references', "References"), text: localize('panelTemplates.referencesText', "The works listed under a heading References are the panel's references, in Learn More") },
		{ id: 'leftOut', label: localize('panelTemplates.leftOut', "Left Out"), text: localize('panelTemplates.leftOutText', "The outputs saved in the notebook, which its code makes again, and the lines of IPython magics and shell commands in Julia code") },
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
				{ id: 'title', label: title, text: localize('panelTemplates.wildTitleText', "The first heading is the panel's title, and the text under it the introduction") },
				{ id: 'headings', label: headings, text: localize('panelTemplates.wildHeadingsText', "The headings of the first level below the title are sections, those of the next level groups, and those of the level after that cards; deeper headings stay in the text") },
				{ id: 'text', label: text, text: localize('panelTemplates.wildTextText', "Its Markdown as the notebook shows it, its formulas, numbered equations, theorems and TikZ drawings typeset") },
				{ id: 'code', label: code, text: localize('panelTemplates.wildCodeText', "Each code cell is a code box, in its place between the texts; it runs after the code before it, in its language, that has not run") },
				...shared,
			],
			make: (notebook, fileName, from) => wildNotebookPanel(notebook, fileName, from),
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
				{ id: 'title', label: title, text: localize('panelTemplates.timeArrowTitleText', "The first heading is the panel's title, and the text under it the introduction") },
				{ id: 'headings', label: headings, text: localize('panelTemplates.timeArrowHeadingsText', "The headings of the first level below the title are steps, and those of the next level sub-steps; headings of the title's own level are parts; deeper headings stay in the text. Without headings after the title, each code cell is a step") },
				{ id: 'text', label: text, text: localize('panelTemplates.timeArrowTextText', "Plain text: formulas stay in LaTeX, links keep their text alone, and images are left out") },
				{ id: 'code', label: code, text: localize('panelTemplates.timeArrowCodeText', "The code cells of a step are joined in its code box, which runs after the steps before it that have not run; a cell in another language than the one before it opens a sub-step") },
				...shared,
			],
			make: (notebook, fileName, from) => notebookToPanel(notebook, fileName, from),
		},
	];
}
