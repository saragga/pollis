/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { toErrorMessage } from '../../../../base/common/errorMessage.js';
import { DisposableStore } from '../../../../base/common/lifecycle.js';
import { FileAccess } from '../../../../base/common/network.js';
import { hasKey } from '../../../../base/common/types.js';
import { localize } from '../../../../nls.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { INotificationService } from '../../../../platform/notification/common/notification.js';
import { IOpenerService } from '../../../../platform/opener/common/opener.js';
import { IStorageService } from '../../../../platform/storage/common/storage.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import { IJupyterNotebook } from '../../model/browser/common/notebookPanel.js';
import { INotebookSource, IPanelTemplate, panelTemplates } from '../../model/browser/common/panelTemplates.js';
import { openInBrowser } from '../../model/browser/handlers/model.handler.js';
import { registerSavableCataloguePage } from '../../model/browser/handlers/savedCatalogue.handler.js';
import { registerScaffoldPageHandlers } from '../../model/browser/handlers/scaffoldPage.handler.js';
import { PANELTEMPLATES_METADATA } from '../../model/browser/webviews/panelTemplates.data.js';
import { buildCatalogueHtml, CatalogueMessage, ICataloguePage, ICatalogueRow, ICatalogueState } from '../../model/browser/webviews/scaffoldCatalogue.js';
import { htmlEsc } from '../../model/browser/webviews/scaffoldParts.js';
import { storedRows, storeRows } from '../../model/browser/webviews/webviewPager.js';
import { INotebookEditorModelResolverService } from '../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../notebook/common/notebookKernelService.js';
import { asWebviewUri } from '../../webview/common/webview.js';
import { WebviewInput } from '../../webviewPanel/browser/webviewEditorInput.js';
import { IWebviewWorkbenchService } from '../../webviewPanel/browser/webviewWorkbenchService.js';
import { compareCss } from './compareShared.js';

// Compose > New Panels > Panel Templates..., in the Catalogue style of the scaffold (scaffoldCatalogue.ts): the templates a
// notebook is made into a panel in (panelTemplates.ts), a row for each, with a drawing of its panels and what it makes
// of a notebook. Open as Panel and Import a Notebook as a Panel... (notebookPanels.ts) open it on their notebook, which
// the page names above the table; Make Panel, on a template's row, makes the panel in it. The page stays open with its
// notebook, so that another template can be tried on it.

/** The command a saved copy of the page runs for Make Panel, with the template's id; notebookPanels.ts registers it. */
export const MAKE_PANEL_FROM_TEMPLATE_COMMAND_ID = 'pollis.panels.makeFromTemplate';

/** The key under which the rows per page chosen are kept. */
const ROWS_PAGE = 'panelTemplates';

/** The folder of the pictures of the templates. */
const PICTURES = 'vs/workbench/contrib/compose/browser/media/panelTemplates';

/** The notebook the page makes panels of: its file's name, and what reads it as it is when a panel is made, undefined when it cannot be read, which is then said. */
export interface IChosenNotebook {
	readonly name: string;
	readonly read: () => Promise<{ readonly notebook: IJupyterNotebook; readonly from: INotebookSource } | undefined>;
}

/** What the page does with notebooks, as notebookPanels.ts does it. */
export interface INotebookActions {
	/** Asks for the file of a notebook; undefined when none is chosen, or it is one Pollis makes no panel of, which is then said. */
	readonly choose: () => Promise<IChosenNotebook | undefined>;
	/** Makes the panel of a notebook in a template, and opens it. */
	readonly make: (template: IPanelTemplate, notebook: IChosenNotebook) => Promise<void>;
}

/** What the page sends: a catalogue's messages, and Choose Notebook. */
type PageMessage = CatalogueMessage | { readonly command: 'chooseNotebook' };

/** The open page, so that a second request shows it again, on its notebook. */
let openPage: { readonly input: WebviewInput; readonly setNotebook: (notebook: IChosenNotebook) => void } | undefined;

/** A template as a row of the catalogue. */
function templateRow(template: IPanelTemplate): ICatalogueRow {
	const make = localize('panelTemplates.makeHint', "Make the panel of the notebook in the template {0}, and open it", template.name);
	return {
		id: template.id,
		search: [template.name, template.style, template.headings, template.text, template.suits].join(' '),
		cells: {
			picture: { image: asWebviewUri(FileAccess.asFileUri(`${PICTURES}/${template.picture}`)).toString(true), text: template.name, hint: make, action: 'make' },
			name: { text: template.name },
			style: { tags: [{ value: template.style }] },
			headings: { text: template.headings },
			text: { text: template.text },
			suits: { text: template.suits },
			make: { text: localize('panelTemplates.makePanel', "Make Panel"), hint: make, action: 'make' },
		},
		details: [{ heading: localize('panelTemplates.whatBecomes', "What Becomes of the Notebook"), lines: template.parts }],
	};
}

/** Opens Panel Templates, or shows it again when it is open, on `notebook` when one is given. */
export function openPanelTemplatesPage(accessor: ServicesAccessor, actions: INotebookActions, notebook?: IChosenNotebook): void {
	const webviewWorkbenchService = accessor.get(IWebviewWorkbenchService);
	const fileService = accessor.get(IFileService);
	const editorService = accessor.get(IEditorService);
	const commandService = accessor.get(ICommandService);
	const openerService = accessor.get(IOpenerService);
	const notificationService = accessor.get(INotificationService);
	const notebookEditorModelResolverService = accessor.get(INotebookEditorModelResolverService);
	const notebookKernelService = accessor.get(INotebookKernelService);
	const pathService = accessor.get(IPathService);
	const storageService = accessor.get(IStorageService);

	if (openPage && !openPage.input.isDisposed()) {
		if (notebook) {
			openPage.setNotebook(notebook);
		}
		webviewWorkbenchService.revealWebview(openPage.input, openPage.input.group ?? -1, false);
		return;
	}
	const title = localize('panelTemplates.pageTitle', "Panel Templates");
	const webviewInput = webviewWorkbenchService.openWebview(
		{
			title,
			options: { retainContextWhenHidden: true },
			contentOptions: { allowScripts: true, localResourceRoots: [FileAccess.asFileUri(PICTURES)] },
			extension: undefined,
		},
		'pollis.panelTemplates',
		title,
		undefined,
		{ group: undefined, preserveFocus: false }
	);
	const disposables = new DisposableStore();
	let chosen = notebook;
	const sendNotebook = () => webviewInput.webview.postMessage({ command: 'notebook', name: chosen?.name ?? '' });
	const setNotebook = (next: IChosenNotebook) => {
		chosen = next;
		sendNotebook();
	};
	openPage = { input: webviewInput, setNotebook };
	webviewInput.webview.setHtml(buildCatalogueHtml(pageOptions(storedRows(storageService, ROWS_PAGE, 40))));
	disposables.add(webviewInput.webview.onDidDispose(() => {
		openPage = undefined;
		disposables.dispose();
	}));
	const data = PANELTEMPLATES_METADATA.panelTemplates;
	disposables.add(registerScaffoldPageHandlers(webviewInput, 'panelTemplates', title, data, openerService, editorService, commandService, notificationService, notebookEditorModelResolverService, notebookKernelService, fileService, pathService, storageService));
	const templates = panelTemplates();
	const state: ICatalogueState = { command: 'state', rows: templates.map(templateRow) };
	disposables.add(registerSavableCataloguePage(webviewInput, commandService, 'panelTemplates', title, data, () => pageOptions(storedRows(storageService, ROWS_PAGE, 40)), () => state));
	disposables.add(webviewInput.webview.onMessage(async (e: { message: PageMessage }) => {
		const message = e.message;
		try {
			if (message.command === 'ready') {
				webviewInput.webview.postMessage(state);
				sendNotebook();
			} else if (message.command === 'rows' && hasKey(message, { rows: true })) {
				storeRows(storageService, ROWS_PAGE, message.rows);
			} else if (message.command === 'link' && hasKey(message, { url: true }) && typeof message.url === 'string' && /^https?:\/\//.test(message.url)) {
				await openInBrowser(message.url, commandService);
			} else if (message.command === 'chooseNotebook') {
				const next = await actions.choose();
				if (next) {
					setNotebook(next);
				}
			} else if (message.command === 'action' && hasKey(message, { action: true, ids: true }) && message.action === 'make') {
				const template = templates.find(candidate => candidate.id === message.ids[0]);
				const source = chosen ?? await actions.choose();
				if (template && source) {
					if (source !== chosen) {
						setNotebook(source);
					}
					await actions.make(template, source);
				}
			}
		} catch (error) {
			notificationService.error(toErrorMessage(error));
		}
	}));
}

/** The page, showing `rows` rows at a time at first: its texts and columns come from here, its rows from the `state` message. */
function pageOptions(rows: number): ICataloguePage {
	return {
		title: localize('panelTemplates.pageTitle', "Panel Templates"),
		omitPoweredBy: true,
		// The pictures of the templates, as the page's webview reads them
		imgSrc: 'https:',
		introHtml: htmlEsc(localize('panelTemplates.intro', "The templates in which Pollis makes a panel of a Julia notebook: what the notebook's headings, text and code become in each. Make Panel makes the panel of the notebook chosen, and Expand shows what becomes of each part of it.")),
		extraCss: `${compareCss}
		.container { max-width: 1300px; }
		.notebookBar { margin: 0 0 8px 0; font-size: 12px; }
		.notebookBar .name { font-family: var(--vscode-editor-font-family); color: #e8a33d; }
		body.vscode-light .notebookBar .name { color: #a8650d; }
		.notebookBar .name.none { font-family: inherit; color: var(--vscode-descriptionForeground); }
		body.vscode-light .notebookBar .name.none { color: var(--vscode-descriptionForeground); }
		/* The drawings of the panels, larger than the small images of other catalogues */
		.catalogue tr.catalogueRow img.cellImage { width: clamp(130px, 19vw, 240px); max-width: none; max-height: none; }
		.catalogue tr.catalogueRow td.titleCell { min-width: 90px; }
		.catalogue tr.catalogueRow button.tag { white-space: nowrap; }
		.catalogue tr.catalogueRow td { vertical-align: middle; }
		/* Make Panel, in the last column, as a button */
		.catalogue tr.catalogueRow td:last-child button.cellText { padding: 4px 10px; font-size: 11px; white-space: nowrap; border-radius: 4px; color: var(--vscode-button-secondaryForeground); background: var(--vscode-button-secondaryBackground); box-shadow: inset 0 0 0 1px var(--vscode-button-background); }
		.catalogue tr.catalogueRow td:last-child button.cellText:hover, .catalogue tr.catalogueRow td:last-child button.cellText:focus-visible { text-decoration: none; color: var(--vscode-button-foreground); background: var(--vscode-button-background); }`,
		rows,
		headHtml: `
		<div class="bar notebookBar">
			<span>${htmlEsc(localize('panelTemplates.notebook', "Notebook:"))}</span>
			<span class="name none" id="notebookName"></span>
			<button class="action" id="chooseNotebook" title="${htmlEsc(localize('panelTemplates.chooseHint', "Choose the file of a notebook: Jupyter, Pluto, Literate.jl or Quarto"))}">${htmlEsc(localize('panelTemplates.choose', "Choose Notebook..."))}</button>
		</div>`,
		extraJs: `
	const NO_NOTEBOOK = ${JSON.stringify(localize('panelTemplates.none', "None chosen: Make Panel asks for one"))};
	document.getElementById('chooseNotebook').addEventListener('click', () => vscode.postMessage({ command: 'chooseNotebook' }));
	window.addEventListener('message', event => {
		if (event.data.command !== 'notebook') { return; }
		const name = document.getElementById('notebookName');
		name.textContent = event.data.name || NO_NOTEBOOK;
		name.classList.toggle('none', !event.data.name);
	});`,
		columns: [
			{ id: 'picture', label: localize('panelTemplates.picture', "Panel"), hint: localize('panelTemplates.pictureHint', "A drawing of the panels the template makes; a click on it makes the panel, as Make Panel does") },
			{ id: 'name', label: localize('panelTemplates.template', "Template"), hint: localize('panelTemplates.templateHint', "The name of the template"), kind: 'title' },
			{ id: 'style', label: localize('panelTemplates.style', "Style"), hint: localize('panelTemplates.styleHint', "The style of the panels it makes"), filter: true },
			{ id: 'headings', label: localize('panelTemplates.headings', "Headings"), hint: localize('panelTemplates.headingsHint', "What the headings of the notebook become") },
			{ id: 'text', label: localize('panelTemplates.text', "Text"), hint: localize('panelTemplates.textHint', "How the text of the notebook is shown") },
			{ id: 'suits', label: localize('panelTemplates.suits', "Suits"), hint: localize('panelTemplates.suitsHint', "The notebooks it suits") },
			{ id: 'make', label: localize('panelTemplates.make', "Make"), hint: localize('panelTemplates.makeColumnHint', "Make the panel of the notebook chosen in the template") },
		],
		// What a copy saved by Save Panel As runs for Make Panel and for a drawing clicked
		commands: { make: MAKE_PANEL_FROM_TEMPLATE_COMMAND_ID },
		text: {
			count: localize('panelTemplates.count', "{0} of {1} templates"),
			searchHint: localize('panelTemplates.searchHint', "The templates whose name, style or description hold these words"),
			noMatch: localize('panelTemplates.noMatch', "No template matches the search and the filters."),
			loading: localize('panelTemplates.loading', "Reading the templates..."),
			unreadable: localize('panelTemplates.unreadable', "The templates could not be read: {0}"),
		},
	};
}
