/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IConfigurationService } from '../../../../../platform/configuration/common/configuration.js';
import { ServicesAccessor } from '../../../../../platform/instantiation/common/instantiation.js';
import { IOpenerService } from '../../../../../platform/opener/common/opener.js';
import { IEditorService } from '../../../../services/editor/common/editorService.js';
import { INotificationService } from '../../../../../platform/notification/common/notification.js';
import { ICommandService } from '../../../../../platform/commands/common/commands.js';
import { IWebviewWorkbenchService } from '../../../webviewPanel/browser/webviewWorkbenchService.js';
import { WebviewInput } from '../../../webviewPanel/browser/webviewEditorInput.js';
import { INotebookEditorModelResolverService } from '../../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../../notebook/common/notebookKernelService.js';
import { ILanguageService } from '../../../../../editor/common/languages/language.js';
import { IThemeService } from '../../../../../platform/theme/common/themeService.js';
import { IFileService } from '../../../../../platform/files/common/files.js';
import { IPathService } from '../../../../services/path/common/pathService.js';
import { IWorkspaceContextService } from '../../../../../platform/workspace/common/workspace.js';
import { IScaffoldPanelData } from '../common/model.types.js';
import { IQuickInputService } from '../../../../../platform/quickinput/common/quickInput.js';
import { ISecretStorageService } from '../../../../../platform/secrets/common/secrets.js';
import { IWebviewService } from '../../../webview/browser/webview.js';
import { IStorageService } from '../../../../../platform/storage/common/storage.js';
import { IFileDialogService } from '../../../../../platform/dialogs/common/dialogs.js';
import { IRequestService } from '../../../../../platform/request/common/request.js';
import { IDatabaseConnectionsService } from '../../../databases/common/databaseConnections.js';
import { registerScaffoldWebviewHandlers } from '../handlers/scaffold.handler.js';
import { IApiKeyProvider } from '../handlers/model.handler.js';
import { IPanelEnvironments, runningPanelEnvironments } from '../handlers/juliaEnvironments.js';

/** A panel built on the shared scaffold. */
export interface IScaffoldPanel {
	/** Short id, e.g. `dstats`: names its ~/.pollis folders and its Next Steps button ids. */
	readonly id: string;
	readonly viewType: string;
	readonly title: string;
	readonly data: IScaffoldPanelData;
	readonly html: () => string;
	/** Credentials the panel's code needs (an API key, a contact): kept in Secret Storage and set as environment variables in the Julia REPL. */
	readonly apiKey?: IApiKeyProvider;
	/**
	 * The Julia environments its code can run in besides the shared one, chosen on its Julia Environment line: its own, and
	 * those of its submenu and its toolbox. Without them, those of the menu item that opens it, as the menus place it.
	 */
	readonly environments?: IPanelEnvironments;
}

/** The panel of each id opened last and still open, which a request to set its inputs sets in place of opening another. */
const lastOpened = new Map<string, WebviewInput>();

/**
 * Open a scaffold panel, optionally on a given model toggle and with some of its inputs set, by their ids. With inputs,
 * the panel of the same id opened last, when it is still open, is shown with them set.
 */
export function openScaffoldWebview(accessor: ServicesAccessor, panel: IScaffoldPanel, initialModel?: string, initialInputs?: Readonly<Record<string, string>>): void {
	// Read while the command that opens the panel runs, from the place of its menu item
	const environments = panel.environments ?? runningPanelEnvironments(panel.title);
	const webviewWorkbenchService = accessor.get(IWebviewWorkbenchService);
	const open = lastOpened.get(panel.id);
	if (initialInputs && open && !open.isDisposed()) {
		webviewWorkbenchService.revealWebview(open, open.group ?? -1, false);
		for (const [input, value] of Object.entries(initialInputs)) {
			open.webview.postMessage({ command: 'setInputValue', input, value });
		}
		return;
	}
	const webviewInput = webviewWorkbenchService.openWebview(
		{
			title: panel.title,
			options: { retainContextWhenHidden: true },
			contentOptions: { allowScripts: true, localResourceRoots: [] },
			extension: undefined,
		},
		panel.viewType,
		panel.title,
		undefined,
		{ group: undefined, preserveFocus: false }
	);

	webviewInput.webview.setHtml(panel.html());
	lastOpened.set(panel.id, webviewInput);
	webviewInput.webview.onDidDispose(() => {
		if (lastOpened.get(panel.id) === webviewInput) {
			lastOpened.delete(panel.id);
		}
	});

	registerScaffoldWebviewHandlers(
		webviewInput,
		panel.id,
		panel.title,
		panel.data,
		initialModel,
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(ICommandService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IConfigurationService),
		accessor.get(IQuickInputService),
		accessor.get(ISecretStorageService),
		accessor.get(IWebviewService),
		accessor.get(IStorageService),
		accessor.get(IFileDialogService),
		accessor.get(IRequestService),
		accessor.get(IDatabaseConnectionsService),
		panel.apiKey,
		initialInputs,
		environments,
	);
}
