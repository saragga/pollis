/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { DisposableStore } from '../../../../base/common/lifecycle.js';
import { ILocalizedString, localize, localize2 } from '../../../../nls.js';
import { Action2, MenuId, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { Categories } from '../../../../platform/action/common/actionCommonCategories.js';
import { BrowserViewCommandId } from '../../../../platform/browserView/common/browserView.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { WebviewInput } from '../../webviewPanel/browser/webviewEditorInput.js';
import { IWebviewWorkbenchService } from '../../webviewPanel/browser/webviewWorkbenchService.js';
import { LIBRARY_PAGE_HELPERS, LIBRARY_PAGE_STYLE } from './libraryPage.js';

// Help > Courses and Guides (helpActions.ts): the courses and guides on other websites that Pollis links to, each
// opened in the integrated browser, and About These Courses and Guides, a page that acknowledges each one's authors,
// licence, website and GitHub repository. The toolboxes add their notebook courses to the same menu
// (toolboxExtensions.ts).

/** Help > Courses and Guides, by the id it has had since it was Notebook Courses, which the toolboxes use too. */
const COURSES_AND_GUIDES_MENU = MenuId.for('MenubarHelpNotebookCoursesMenu');

/** A course or guide on another website, with what its authors say of it. */
interface ICourseOrGuide {
	readonly id: string;
	/** Its name in the Command Palette. */
	readonly title: ILocalizedString;
	/** Its name in the menu, with its mnemonic. */
	readonly mnemonicTitle: string;
	readonly order: number;
	readonly url: string;
	/** What it is, as its authors describe it. */
	readonly description: string;
	readonly authors: readonly string[];
	/** Its licences, as its authors state them. */
	readonly licences: readonly { readonly name: string; readonly url: string }[];
	readonly github: string;
	/** When its website was last built, as the website says; undefined when it does not say. */
	readonly lastBuilt?: string;
}

const COURSES_AND_GUIDES: readonly ICourseOrGuide[] = [
	{
		id: 'pollis.action.openComputationalThinking',
		title: localize2('openComputationalThinking', "MIT Introduction to Computational Thinking (Pluto Notebooks)"),
		mnemonicTitle: localize({ key: 'miComputationalThinking', comment: ['&& denotes a mnemonic'] }, "&&MIT Introduction to Computational Thinking (Pluto)"),
		order: 1,
		url: 'https://computationalthinking.mit.edu',
		description: localize('coursesAndGuides.computationalThinking', "Course 18.S191 at MIT, Introduction to Computational Thinking with Julia, in Pluto notebooks."),
		authors: ['Alan Edelman', 'David P. Sanders', 'Fons van der Plas'],
		licences: [
			{ name: localize('coursesAndGuides.textLicence', "Text: {0}", 'CC BY-SA 4.0'), url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
			{ name: localize('coursesAndGuides.codeLicence', "Code: {0}", 'MIT'), url: 'https://opensource.org/licenses/MIT' },
		],
		github: 'https://github.com/mitmath/computational-thinking',
	},
	{
		id: 'pollis.action.openModernJuliaWorkflows',
		title: localize2('openModernJuliaWorkflows', "Modern Julia Workflows"),
		mnemonicTitle: localize({ key: 'miModernJuliaWorkflows', comment: ['&& denotes a mnemonic'] }, "Modern &&Julia Workflows"),
		order: 2,
		url: 'https://modernjuliaworkflows.org',
		description: localize('coursesAndGuides.modernJuliaWorkflows', "Blog posts on best practices for Julia development."),
		authors: ['G. Dalle', 'J. Smit', 'A. Hill'],
		licences: [{ name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' }],
		github: 'https://github.com/modernjuliaworkflows/modernjuliaworkflows.github.io',
		lastBuilt: localize('coursesAndGuides.modernJuliaWorkflowsBuilt', "December 5, 2026"),
	},
];

/** The links the page may open: the websites, licences and repositories above. */
const PAGE_LINKS = new Set(COURSES_AND_GUIDES.flatMap(entry => [entry.url, entry.github, ...entry.licences.map(licence => licence.url)]));

for (const entry of COURSES_AND_GUIDES) {
	registerAction2(class extends Action2 {
		constructor() {
			super({
				id: entry.id,
				title: { ...entry.title, mnemonicTitle: entry.mnemonicTitle },
				category: Categories.Help,
				f1: true,
				menu: { id: COURSES_AND_GUIDES_MENU, group: '1_links', order: entry.order }
			});
		}

		// In the integrated browser, as every link of Pollis
		run(accessor: ServicesAccessor): void {
			accessor.get(ICommandService).executeCommand(BrowserViewCommandId.Open, entry.url);
		}
	});
}

type CoursesAndGuidesMessage = { readonly command: 'link'; readonly url: string };

/** The open page, so a second request shows it again. */
let openPage: WebviewInput | undefined;

/** Opens About These Courses and Guides, or shows it again when it is open. */
function openCoursesAndGuidesPage(accessor: ServicesAccessor): void {
	const webviewWorkbenchService = accessor.get(IWebviewWorkbenchService);
	const commandService = accessor.get(ICommandService);

	if (openPage && !openPage.isDisposed()) {
		webviewWorkbenchService.revealWebview(openPage, openPage.group ?? -1, false);
		return;
	}
	const title = localize('coursesAndGuides.title', "About These Courses and Guides");
	const webviewInput = webviewWorkbenchService.openWebview(
		{
			title,
			options: {},
			contentOptions: { allowScripts: true, localResourceRoots: [] },
			extension: undefined,
		},
		'pollis.coursesAndGuides',
		title,
		undefined,
		{ group: undefined, preserveFocus: false }
	);
	webviewInput.webview.setHtml(pageHtml());
	openPage = webviewInput;

	const disposables = new DisposableStore();
	disposables.add(webviewInput.webview.onDidDispose(() => {
		openPage = undefined;
		disposables.dispose();
	}));
	disposables.add(webviewInput.webview.onMessage((e: { message: CoursesAndGuidesMessage }) => {
		if (e.message.command === 'link' && PAGE_LINKS.has(e.message.url)) {
			commandService.executeCommand(BrowserViewCommandId.Open, e.message.url);
		}
	}));
}

/** The page: an entry for each course or guide, with its authors, licences, website and GitHub repository. */
function pageHtml(): string {
	const text = {
		title: localize('coursesAndGuides.title', "About These Courses and Guides"),
		intro: localize('coursesAndGuides.intro', "Help > Courses and Guides opens these courses and guides on their authors' websites, under their licences. With thanks to their authors."),
		by: localize('coursesAndGuides.by', "By {0}", '{0}'),
		lastBuilt: localize('coursesAndGuides.lastBuilt', "Last built: {0}", '{0}'),
		website: localize('coursesAndGuides.website', "Website"),
		github: localize('coursesAndGuides.github', "GitHub"),
	};
	const entries = COURSES_AND_GUIDES.map(entry => ({
		title: entry.title.value, description: entry.description, authors: entry.authors, licences: entry.licences,
		url: entry.url, github: entry.github, lastBuilt: entry.lastBuilt,
	}));
	return `<!DOCTYPE html>
<html lang="en">
<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline';">
	<style>${LIBRARY_PAGE_STYLE}
	.entry { margin: 0 0 20px 0; max-width: 900px; }
	.entry .title { font-size: 14px; font-weight: 600; }
	.entry div { margin-top: 3px; }</style>
</head>
<body>
<div class="container">
	<div class="title-row">
		<h1>${text.title}</h1>
	</div>
	<p class="subtitle">${text.intro}</p>
	<div id="entries"></div>
</div>
<script>
	const vscode = acquireVsCodeApi();
	const TEXT = ${JSON.stringify(text)};
	const ENTRIES = ${JSON.stringify(entries)};
	${LIBRARY_PAGE_HELPERS}

	// The authors in words: A, A and B, A, B and C
	function authorsOf(authors) {
		return authors.length <= 2 ? authors.join(' and ') : authors.slice(0, -1).join(', ') + ' and ' + authors[authors.length - 1];
	}

	// A link that opens url in the integrated browser, as the title of an entry or as a text button
	function opener(label, url, className) {
		const node = className ? element('span', className, label) : link(label, () => vscode.postMessage({ command: 'link', url }));
		if (className) {
			node.addEventListener('click', () => vscode.postMessage({ command: 'link', url }));
		}
		node.title = url;
		return node;
	}

	// (a) its title, which opens its website, (b) what it is, (c) its authors, (d) its licences, (e) when it was last
	// built, (f) its website and its GitHub repository
	const box = document.getElementById('entries');
	for (const entry of ENTRIES) {
		const node = element('div', 'entry');
		const title = opener(entry.title, entry.url, 'title');
		node.appendChild(title);
		node.appendChild(element('div', '', entry.description));
		node.appendChild(element('div', 'small', TEXT.by.replace('{0}', authorsOf(entry.authors))));
		const licences = element('div', 'small');
		entry.licences.forEach((licence, index) => {
			if (index) {
				licences.appendChild(document.createTextNode(' \\u00b7 '));
			}
			licences.appendChild(opener(licence.name, licence.url));
		});
		node.appendChild(licences);
		if (entry.lastBuilt) {
			node.appendChild(element('div', 'small', TEXT.lastBuilt.replace('{0}', entry.lastBuilt)));
		}
		const links = element('div', 'small');
		links.appendChild(opener(TEXT.website, entry.url));
		links.appendChild(document.createTextNode(' \\u00b7 '));
		links.appendChild(opener(TEXT.github, entry.github));
		node.appendChild(links);
		box.appendChild(node);
	}
</script>
</body>
</html>`;
}

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pollis.action.aboutCoursesAndGuides',
			title: {
				...localize2('aboutCoursesAndGuides', "About These Courses and Guides"),
				mnemonicTitle: localize({ key: 'miAboutCoursesAndGuides', comment: ['&& denotes a mnemonic'] }, "&&About These Courses and Guides"),
			},
			category: Categories.Help,
			f1: true,
			menu: { id: COURSES_AND_GUIDES_MENU, group: '9_about', order: 1 },
		});
	}
	run(accessor: ServicesAccessor): void {
		openCoursesAndGuidesPage(accessor);
	}
});
