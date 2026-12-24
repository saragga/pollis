/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/*
 * Catalogue panels: a Catalogue page saved by Save Panel As, opened from its TOML, shows the rows the page showed then,
 * with its search, filters, sorting, details, cards, overview, Query the Table and Open as Notebook; its links open in
 * Pollis's browser, and its actions run the commands of Pollis the page named for them. And the pages themselves, which
 * Save Panel As saves while they are the active tab.
 */

import { toErrorMessage } from '../../../../../base/common/errorMessage.js';
import { DisposableStore, IDisposable } from '../../../../../base/common/lifecycle.js';
import { hasKey } from '../../../../../base/common/types.js';
import { URI } from '../../../../../base/common/uri.js';
import { ICommandService } from '../../../../../platform/commands/common/commands.js';
import { IFileService } from '../../../../../platform/files/common/files.js';
import { INotificationService } from '../../../../../platform/notification/common/notification.js';
import { IOpenerService } from '../../../../../platform/opener/common/opener.js';
import { IStorageService } from '../../../../../platform/storage/common/storage.js';
import { IEditorService } from '../../../../services/editor/common/editorService.js';
import { IPathService } from '../../../../services/path/common/pathService.js';
import { INotebookEditorModelResolverService } from '../../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../../notebook/common/notebookKernelService.js';
import { asWebviewUri } from '../../../webview/common/webview.js';
import { WebviewInput } from '../../../webviewPanel/browser/webviewEditorInput.js';
import { IScaffoldPanel, registerSavableScaffoldPage } from '../commands/scaffold.command.js';
import { IScaffoldPanelData } from '../common/model.types.js';
import { CatalogueMessage, ICataloguePage, ICatalogueState, savedCatalogue, savedCatalogueHtml, savedCatalogueWithImages } from '../webviews/scaffoldCatalogue.js';
import { storedRows, storeRows } from '../webviews/webviewPager.js';
import { openInBrowser } from './model.handler.js';
import { SAVE_PANEL_AS_COMMAND_ID } from './scaffold.handler.js';
import { registerScaffoldPageHandlers } from './scaffoldPage.handler.js';

/** The rows a catalogue shows at a time at first, until the user chooses another number. */
const CATALOGUE_ROWS = 40;

/** The commands of Pollis that the actions of a saved catalogue may run, as the pages that name them allow them. */
const allowedCommands = new Set<string>();

/**
 * Lets the actions of saved catalogues run the command `id`, with `{ ids, index }`: the ids of the rows and, for a cell
 * of several images, the place of the one shown. A page that names a command in its `commands` allows it.
 */
export function allowCatalogueCommand(id: string): void {
	allowedCommands.add(id);
}

/** What an action of a saved catalogue gives its command: the ids of the rows, and the place of the image shown of a cell of several. */
export function catalogueActionArguments(args: unknown): { readonly ids: readonly string[]; readonly index?: number } {
	const value = typeof args === 'object' && args !== null ? args as { readonly ids?: unknown; readonly index?: unknown } : {};
	const ids = Array.isArray(value.ids) ? value.ids.filter((id): id is string => typeof id === 'string') : [];
	return { ids, ...(typeof value.index === 'number' ? { index: value.index } : {}) };
}

/** The name the rows per page a saved catalogue shows are kept by (webviewPager.ts). */
function rowsPage(panel: IScaffoldPanel): string {
	return `savedCatalogue.${panel.id}`;
}

/** The page of the saved catalogue of `panel`, with the rows per page the user last chose for it. */
export function savedCatalogueOpeningHtml(panel: IScaffoldPanel, storageService: IStorageService): string {
	return panel.data.catalogue
		? savedCatalogueHtml(panel.title, panel.data.intro ?? '', panel.data.catalogue, storedRows(storageService, rowsPage(panel), CATALOGUE_ROWS))
		: panel.html();
}

/**
 * Save Panel As on the bar on the right edge of a page that is not a panel of the scaffold: its icon shown once the page
 * is loaded, and the command run when it is clicked.
 */
function wireSavePanelAs(webviewInput: WebviewInput, disposables: DisposableStore, commandService: ICommandService): void {
	disposables.add(webviewInput.webview.onMessage(async (e: { message: { readonly command?: unknown } }) => {
		if (e.message.command === 'ready') {
			webviewInput.webview.postMessage({ command: 'floatBarSavable' });
		} else if (e.message.command === 'savePanelAs') {
			await commandService.executeCommand(SAVE_PANEL_AS_COMMAND_ID);
		}
	}));
}

/** The services a saved catalogue's handlers use. */
export interface ISavedCatalogueServices {
	readonly openerService: IOpenerService;
	readonly editorService: IEditorService;
	readonly commandService: ICommandService;
	readonly notificationService: INotificationService;
	readonly notebookEditorModelResolverService: INotebookEditorModelResolverService;
	readonly notebookKernelService: INotebookKernelService;
	readonly fileService: IFileService;
	readonly pathService: IPathService;
	readonly storageService: IStorageService;
}

/**
 * Answers the saved catalogue of `panel` in the tab `webviewInput`: Ask Pollis, Learn More, Powered by, Query the
 * Table and Open as Notebook as a Catalogue page has them; its rows once the page is loaded, the images of its cells
 * from their files; its links, its rows per page, its actions, and Save Panel As.
 */
export function registerSavedCatalogueHandlers(webviewInput: WebviewInput, panel: IScaffoldPanel, services: ISavedCatalogueServices): IDisposable {
	const disposables = new DisposableStore();
	const { commandService, notificationService, storageService } = services;
	disposables.add(registerScaffoldPageHandlers(webviewInput, panel.id, panel.title, panel.data, services.openerService, services.editorService, commandService, notificationService, services.notebookEditorModelResolverService, services.notebookKernelService, services.fileService, services.pathService, storageService));
	wireSavePanelAs(webviewInput, disposables, commandService);
	const catalogue = panel.data.catalogue;
	disposables.add(webviewInput.webview.onDidDispose(() => disposables.dispose()));
	disposables.add(webviewInput.webview.onMessage(async (e: { message: CatalogueMessage }) => {
		const message = e.message;
		try {
			if (message.command === 'ready' && catalogue) {
				// A file of an image as an address of the page's webview, which may read the folder of the panel's TOML
				const shown = savedCatalogueWithImages(catalogue, image => image.startsWith('file:') ? asWebviewUri(URI.parse(image)).toString(true) : image);
				const state: ICatalogueState = { ...shown.state, command: 'state' };
				webviewInput.webview.postMessage(state);
			} else if (message.command === 'rows' && hasKey(message, { rows: true })) {
				storeRows(storageService, rowsPage(panel), message.rows);
			} else if (message.command === 'link' && hasKey(message, { url: true }) && typeof message.url === 'string' && /^https?:\/\//.test(message.url)) {
				await openInBrowser(message.url, commandService);
			} else if (message.command === 'action' && hasKey(message, { action: true, ids: true })) {
				const command = catalogue?.commands?.[message.action];
				if (command && allowedCommands.has(command)) {
					await commandService.executeCommand(command, { ids: message.ids, ...(typeof message.index === 'number' ? { index: message.index } : {}) });
				}
			}
		} catch (error) {
			notificationService.error(toErrorMessage(error));
		}
	}));
	return disposables;
}

/** The parts of a page's panel data that a saved catalogue keeps: Powered by and Learn More. */
function learnMoreData(data: IScaffoldPanelData): IScaffoldPanelData {
	return {
		packages: data.packages,
		wikis: data.wikis,
		notebooks: data.notebooks,
		notebookSections: data.notebookSections,
		references: data.references,
		...(data.requires ? { requires: data.requires } : {}),
		...(data.faq ? { faq: data.faq } : {}),
	};
}

/**
 * Lets Save Panel As save the Catalogue page in the tab `webviewInput` while it is the active tab, as the panel `id`
 * (its view type `pollis.<id>`) titled `title`: `page` gives the page as it is drawn, `state` what it shows now, `data`
 * its Powered by and Learn More. The icon of Save Panel As is shown on the bar on the right edge of the page.
 */
export function registerSavableCataloguePage(webviewInput: WebviewInput, commandService: ICommandService, id: string, title: string, data: IScaffoldPanelData, page: () => ICataloguePage, state: () => ICatalogueState | undefined): IDisposable {
	const disposables = new DisposableStore();
	wireSavePanelAs(webviewInput, disposables, commandService);
	disposables.add(registerSavableScaffoldPage(webviewInput, () => {
		const drawn = page();
		const catalogue = savedCatalogue(drawn, state());
		const panelData: IScaffoldPanelData = { ...learnMoreData(data), style: 'catalogue', intro: drawn.introHtml, catalogue };
		return { id, viewType: `pollis.${id}`, title, data: panelData, html: () => savedCatalogueHtml(title, drawn.introHtml, catalogue, CATALOGUE_ROWS) };
	}));
	return disposables;
}
