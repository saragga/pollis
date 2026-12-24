/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { DisposableStore } from '../../../../../base/common/lifecycle.js';
import { ICommandService } from '../../../../../platform/commands/common/commands.js';
import { IFileService } from '../../../../../platform/files/common/files.js';
import { INotificationService } from '../../../../../platform/notification/common/notification.js';
import { IOpenerService } from '../../../../../platform/opener/common/opener.js';
import { IStorageService } from '../../../../../platform/storage/common/storage.js';
import { IEditorService } from '../../../../services/editor/common/editorService.js';
import { IPathService } from '../../../../services/path/common/pathService.js';
import { getVoiceLanguage, getVoiceWriteIn, setVoiceLanguage, setVoiceWriteIn } from '../../../compose/browser/composerVoice.js';
import { handlePanelAskMessage, PanelAskMessage } from '../../../compose/browser/askPollisAttach.js';
import { INotebookEditorModelResolverService } from '../../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../../notebook/common/notebookKernelService.js';
import { IWebviewWorkbenchService } from '../../../webviewPanel/browser/webviewWorkbenchService.js';
import { IScaffoldPanelData } from '../common/model.types.js';
import { panelCitedKeys } from '../common/tomlPanelData.js';
import { createReplRunsWiring, createCustomCopyWiring, createReferenceWiring, createSqlStepsWiring, createVideoWiring, IApiKeyWiring, openCellsInSqlNotebook, openInBrowser, openNotebookByFile, openWikiByFile, sendToJuliaRepl } from './model.handler.js';
import { catalogueNotebookCells, ICatalogueNotebookRequest } from './catalogueNotebook.js';
import { createCodeHoverWiring } from './codeHover.js';
import { postLearnMoreData } from './scaffold.handler.js';
import { createFloatBarWiring } from './floatBar.js';

/** Messages a page in the Time Arrow style sends that are not handled by the shared wirings of model.handler.ts. */
type ScaffoldPageMessage =
	| { command: 'openNotebook'; target: string }
	| { command: 'openWiki'; target: string }
	| { command: 'openUrl'; url: string }
	| PanelAskMessage
	| { command: 'voiceLanguage'; value: string }
	| { command: 'voiceWriteIn'; value: string }
	| { command: 'setApiKey'; field?: number }
	| { command: 'clearApiKey'; field?: number }
	| ({ command: 'openCatalogueAsNotebook' } & Partial<ICatalogueNotebookRequest>)
	| { command: 'runCatalogueQuery'; target: 'juliaRepl' | 'newFile'; code: string }
	| { command: 'colorize'; language?: string; code: string; target?: string };

/**
 * What a page in the Time Arrow style of the scaffold has of a panel's handler: its Ask Pollis, Powered by, Learn
 * More and the queries of its Next Steps (`sqlSteps`). The page's own messages stay with the page. The store is disposed with the webview.
 * `apiKey`, made by `createApiKeyWiring` for a page whose code needs credentials, fills its Credentials line; the page
 * prepends its `replPrefix` to the code it sends to the Julia REPL.
 */
export function registerScaffoldPageHandlers(
	webviewInput: ReturnType<IWebviewWorkbenchService['openWebview']>,
	panelId: string,
	panelTitle: string,
	data: IScaffoldPanelData,
	openerService: IOpenerService,
	editorService: IEditorService,
	commandService: ICommandService,
	notificationService: INotificationService,
	notebookEditorModelResolverService: INotebookEditorModelResolverService,
	notebookKernelService: INotebookKernelService,
	fileService: IFileService,
	pathService: IPathService,
	storageService: IStorageService,
	apiKey?: IApiKeyWiring,
): DisposableStore {
	const disposables = new DisposableStore();
	createCustomCopyWiring(webviewInput.webview, disposables, data.wikis, data.notebooks, fileService, pathService, editorService, commandService, notificationService);
	createReferenceWiring(webviewInput.webview, disposables, panelId, data.references, fileService, pathService, commandService, notificationService);
	createVideoWiring(webviewInput.webview, disposables, panelId, data.packages, fileService, pathService, commandService, notificationService);
	createCodeHoverWiring(webviewInput.webview, disposables, commandService);
	createSqlStepsWiring(webviewInput.webview, disposables, commandService, editorService);
	createReplRunsWiring(webviewInput.webview, disposables, commandService);
	createFloatBarWiring(webviewInput.webview, disposables, storageService, commandService);

	setTimeout(() => {
		postLearnMoreData(webviewInput.webview, data);
		// The languages spoken and written of Ask Pollis beside the title, which the HTML is made without
		webviewInput.webview.postMessage({ command: 'voiceLanguage', value: getVoiceLanguage(storageService) });
		webviewInput.webview.postMessage({ command: 'voiceWriteIn', value: getVoiceWriteIn(storageService) });
		void apiKey?.postStatus();
	}, 0);

	disposables.add(webviewInput.webview.onDidDispose(() => disposables.dispose()));
	disposables.add(webviewInput.webview.onMessage(async (e: { message: ScaffoldPageMessage }) => {
		const msg = e.message;
		switch (msg.command) {
			case 'openNotebook':
				await openNotebookByFile(msg.target, data.notebooks, openerService, editorService, notebookKernelService, notebookEditorModelResolverService);
				break;
			case 'openWiki':
				await openWikiByFile(msg.target, data.wikis, openerService, editorService, commandService);
				break;
			case 'openUrl':
				if (msg.url) { await openInBrowser(msg.url, commandService); }
				break;
			case 'askPollis':
			case 'askPollisModel':
			case 'attachFile':
			case 'pickDataset':
			case 'pickDatabase':
			case 'openPdf':
				// Answered in Ask Pollis beside the page, from its wikis and its packages' vignettes first
				await handlePanelAskMessage(msg, webviewInput.webview, commandService, { title: panelTitle, packages: [...data.packages.map(pkg => pkg.name), ...(data.requires ?? [])], references: panelCitedKeys(data) });
				break;
			case 'voiceLanguage':
				setVoiceLanguage(storageService, msg.value);
				break;
			case 'voiceWriteIn':
				setVoiceWriteIn(storageService, msg.value);
				break;
			case 'setApiKey':
				await apiKey?.handleSet(typeof msg.field === 'number' ? msg.field : undefined);
				break;
			case 'clearApiKey':
				await apiKey?.handleClear(typeof msg.field === 'number' ? msg.field : undefined);
				break;
			case 'runCatalogueQuery':
				// A query of Query the Table, under a catalogue's table, in Julia: run in the Julia REPL, or opened in a new file
				if (typeof msg.code !== 'string') {
					break;
				}
				if (msg.target === 'juliaRepl') {
					await sendToJuliaRepl(msg.code, commandService);
				} else if (msg.target === 'newFile') {
					await editorService.openEditor({ resource: undefined, contents: msg.code, languageId: 'julia' });
				}
				break;
			case 'colorize':
				// The Julia code of Query the Table in the theme's colours; its SQL is coloured by createSqlStepsWiring
				if (msg.language === 'julia' && msg.target === 'catalogueQuery' && typeof msg.code === 'string') {
					const colorized = await commandService.executeCommand<{ readonly html: string; readonly css: string }>('_pollis.webview.colorizeCode', msg.code, 'julia');
					if (colorized) {
						webviewInput.webview.postMessage({ command: 'colorizedCode', html: colorized.html, css: colorized.css, target: msg.target });
					}
				}
				break;
			case 'openCatalogueAsNotebook': {
				// Open as Notebook of a Catalogue page: its table and the rows it shows, as SQL cells for DuckDB SQL (Pollis)
				if (!Array.isArray(msg.columns) || !Array.isArray(msg.rows)) {
					break;
				}
				const request: ICatalogueNotebookRequest = {
					intro: typeof msg.intro === 'string' ? msg.intro : '',
					columns: msg.columns,
					filters: Array.isArray(msg.filters) ? msg.filters : [],
					sections: Array.isArray(msg.sections) ? msg.sections : [],
					rows: msg.rows,
					search: typeof msg.search === 'string' ? msg.search : '',
					chosen: typeof msg.chosen === 'object' && msg.chosen !== null ? msg.chosen : {},
					sortField: typeof msg.sortField === 'string' ? msg.sortField : '',
					sortDescending: msg.sortDescending === true,
				};
				await openCellsInSqlNotebook(catalogueNotebookCells(panelTitle, request), notebookEditorModelResolverService, editorService, notebookKernelService);
				break;
			}
		}
	}));
	return disposables;
}
