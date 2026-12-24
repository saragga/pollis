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
import { URI } from '../../../../../base/common/uri.js';
import { Emitter, Event } from '../../../../../base/common/event.js';
import { IDisposable, toDisposable } from '../../../../../base/common/lifecycle.js';
import { dirname } from '../../../../../base/common/resources.js';
import { localize } from '../../../../../nls.js';
import { IQuickInputService } from '../../../../../platform/quickinput/common/quickInput.js';
import { ISecretStorageService } from '../../../../../platform/secrets/common/secrets.js';
import { IWebviewService } from '../../../webview/browser/webview.js';
import { IStorageService, StorageScope, StorageTarget } from '../../../../../platform/storage/common/storage.js';
import { ILifecycleService } from '../../../../services/lifecycle/common/lifecycle.js';
import { IFileDialogService } from '../../../../../platform/dialogs/common/dialogs.js';
import { IRequestService } from '../../../../../platform/request/common/request.js';
import { IDatabaseConnectionsService } from '../../../databases/common/databaseConnections.js';
import { pollisResourceRoots } from '../handlers/liveResults.js';
import { registerScaffoldWebviewHandlers } from '../handlers/scaffold.handler.js';
import { registerSavedCatalogueHandlers, savedCatalogueOpeningHtml } from '../handlers/savedCatalogue.handler.js';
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
	/** The TOML the panel was made from, when it was: a panel made from a notebook, or opened from a file. */
	readonly toml?: string;
	/** The TOML file of the panel, when it was opened from one or saved. */
	readonly file?: URI;
	/** Made from a notebook and not saved yet: its tab says so until Save Panel As saves it. */
	readonly unsaved?: boolean;
}

/** The panel of each id opened last and still open, which a request to set its inputs sets in place of opening another. */
const lastOpened = new Map<string, WebviewInput>();

/** The panel each open tab of the scaffold shows, as it was opened or last saved: Save Panel As saves it. */
const openPanels = new Map<WebviewInput, IScaffoldPanel>();
const openPanelsChanged = new Emitter<void>();

/** Fires when a tab of a panel of the scaffold opens or closes, after it is recorded: whether the active tab is a panel may have changed. */
export const onDidChangeOpenScaffoldPanels: Event<void> = openPanelsChanged.event;

/** The pages that are not panels of the scaffold that Save Panel As saves as panels, as Catalogue pages: each tab's panel as it is now. */
const savablePages = new Map<WebviewInput, () => IScaffoldPanel | undefined>();

/**
 * Lets Save Panel As save the page in the tab `input`, not a panel of the scaffold, as the panel `panel` gives, made
 * when it is saved; until the disposable returned is disposed, or the tab closes.
 */
export function registerSavableScaffoldPage(input: WebviewInput, panel: () => IScaffoldPanel | undefined): IDisposable {
	savablePages.set(input, panel);
	openPanelsChanged.fire();
	const forget = () => {
		if (savablePages.get(input) === panel) {
			savablePages.delete(input);
			openPanelsChanged.fire();
		}
	};
	const listener = input.webview.onDidDispose(forget);
	return toDisposable(() => {
		listener.dispose();
		forget();
	});
}

/** The panel the tab `input` shows, when it is a panel of the scaffold or a page Save Panel As saves as one. */
export function scaffoldPanelOf(input: unknown): IScaffoldPanel | undefined {
	return input instanceof WebviewInput ? openPanels.get(input) ?? savablePages.get(input)?.() : undefined;
}

/** Whether `input` is the tab of a panel of the scaffold, or of a page Save Panel As saves as one. */
export function isScaffoldPanelInput(input: unknown): boolean {
	return input instanceof WebviewInput && (openPanels.has(input) || savablePages.has(input));
}

/** The title of a panel's tab: with (Unsaved) after it while a panel made from a notebook is not saved. */
function tabTitle(panel: IScaffoldPanel): string {
	return panel.unsaved ? localize('scaffold.unsavedTitle', "{0} (Unsaved)", panel.title) : panel.title;
}

/** Records that the panel of the tab `input` is saved, as `toml` in `file`: its tab no longer says (Unsaved). */
export function markScaffoldPanelSaved(storageService: IStorageService, input: WebviewInput, file: URI, toml: string): void {
	const panel = openPanels.get(input);
	if (!panel) {
		return;
	}
	const saved: IScaffoldPanel = { ...panel, file, toml, unsaved: false };
	openPanels.set(input, saved);
	input.setWebviewTitle(tabTitle(saved));
	recordRevivable(storageService, input.viewType, saved);
}

/**
 * How to make again, after a reload of the window, a panel that Pollis does not build in: the TOML of one made from a
 * notebook and not saved, or the file of one opened from a file or saved.
 */
export interface IRevivablePanel {
	readonly name: string;
	readonly toml?: string;
	/** The TOML file, as a URI string. */
	readonly file?: string;
}

/** The workspace's record of the panels to make again after a reload, by the view type of their tabs (tabViewType). */
const REVIVABLE_PANELS_KEY = 'pollis.scaffold.revivablePanels';

function revivablePanels(storageService: IStorageService): Record<string, IRevivablePanel> {
	try {
		const read = JSON.parse(storageService.get(REVIVABLE_PANELS_KEY, StorageScope.WORKSPACE, '{}'));
		return typeof read === 'object' && read !== null ? read : {};
	} catch {
		return {};
	}
}

function storeRevivablePanels(storageService: IStorageService, panels: Record<string, IRevivablePanel>): void {
	if (Object.keys(panels).length) {
		storageService.store(REVIVABLE_PANELS_KEY, JSON.stringify(panels), StorageScope.WORKSPACE, StorageTarget.MACHINE);
	} else {
		storageService.remove(REVIVABLE_PANELS_KEY, StorageScope.WORKSPACE);
	}
}

/** Whether a reload of the window makes `panel` again: one made from a TOML, not built into Pollis. */
function isRevivable(panel: IScaffoldPanel): boolean {
	return panel.file !== undefined || (panel.unsaved === true && panel.toml !== undefined);
}

/**
 * The view type of a new tab for `panel`: the panel's, or, for one not built into Pollis when an open tab has that one,
 * as the panels of one notebook in two templates do, the same with a number after it. So each open tab has its own
 * record of the panel to make again after a reload.
 */
function tabViewType(editorService: IEditorService, panel: IScaffoldPanel): string {
	if (!isRevivable(panel)) {
		return panel.viewType;
	}
	const taken = new Set(editorService.editors.flatMap(editor => editor instanceof WebviewInput ? [editor.viewType] : []));
	let viewType = panel.viewType;
	for (let n = 2; taken.has(viewType); n++) {
		viewType = `${panel.viewType}-${n}`;
	}
	return viewType;
}

/** Records how to make `panel`, in the tab of `viewType`, again after a reload, when it is not built into Pollis. */
function recordRevivable(storageService: IStorageService, viewType: string, panel: IScaffoldPanel): void {
	if (!isRevivable(panel)) {
		return;
	}
	const panels = revivablePanels(storageService);
	panels[viewType] = panel.file
		? { name: panel.id, file: panel.file.toString() }
		: { name: panel.id, toml: panel.toml };
	storeRevivablePanels(storageService, panels);
}

/** Forgets how to make again the panel in the tab of `viewType`, closed by the user, unless another open tab has it. */
export function forgetRevivable(storageService: IStorageService, viewType: string): void {
	if ([...openPanels].some(([input, panel]) => input.viewType === viewType && isRevivable(panel))) {
		return;
	}
	const panels = revivablePanels(storageService);
	if (panels[viewType]) {
		delete panels[viewType];
		storeRevivablePanels(storageService, panels);
	}
}

/** How to make again, after a reload, the panel in the tab of `viewType`, when the workspace recorded it. */
export function revivablePanelOf(storageService: IStorageService, viewType: string): IRevivablePanel | undefined {
	return revivablePanels(storageService)[viewType];
}

/** Whether the open tab `input` shows a panel that a reload of the window makes again. */
export function isRevivableScaffoldInput(input: WebviewInput): boolean {
	const panel = openPanels.get(input);
	return panel !== undefined && isRevivable(panel);
}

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
			title: tabTitle(panel),
			options: { retainContextWhenHidden: true },
			contentOptions: { allowScripts: true, localResourceRoots: [] },
			extension: undefined,
		},
		tabViewType(accessor.get(IEditorService), panel),
		tabTitle(panel),
		undefined,
		{ group: undefined, preserveFocus: false }
	);

	attachScaffoldPanel(accessor, webviewInput, panel, initialModel, initialInputs, environments);
}

/**
 * Shows `panel` in the tab `webviewInput`, opened for it or made again after a reload of the window, and answers its
 * messages.
 */
export function attachScaffoldPanel(accessor: ServicesAccessor, webviewInput: WebviewInput, panel: IScaffoldPanel, initialModel?: string, initialInputs?: Readonly<Record<string, string>>, environments?: IPanelEnvironments): void {
	const storageService = accessor.get(IStorageService);
	const lifecycleService = accessor.get(ILifecycleService);
	webviewInput.setWebviewTitle(tabTitle(panel));
	// A saved catalogue's images are files beside its TOML
	if (panel.data.catalogue && panel.file) {
		webviewInput.webview.contentOptions = { ...webviewInput.webview.contentOptions, localResourceRoots: [dirname(panel.file)] };
	}
	// The files of Pollis its page loads: the fonts of its skin, the scripts of its live charts
	const roots = pollisResourceRoots(panel.data);
	if (roots.length) {
		webviewInput.webview.contentOptions = { ...webviewInput.webview.contentOptions, localResourceRoots: roots };
	}
	webviewInput.webview.setHtml(panel.data.catalogue ? savedCatalogueOpeningHtml(panel, storageService) : panel.html());
	lastOpened.set(panel.id, webviewInput);
	openPanels.set(webviewInput, panel);
	recordRevivable(storageService, webviewInput.viewType, panel);
	openPanelsChanged.fire();
	webviewInput.webview.onDidDispose(() => {
		openPanels.delete(webviewInput);
		// Closed by the user, not by the window closing or reloading, which keeps it to make again
		if (!lifecycleService.willShutdown) {
			forgetRevivable(storageService, webviewInput.viewType);
		}
		openPanelsChanged.fire();
		if (lastOpened.get(panel.id) === webviewInput) {
			lastOpened.delete(panel.id);
		}
	});

	if (panel.data.catalogue) {
		registerSavedCatalogueHandlers(webviewInput, panel, {
			openerService: accessor.get(IOpenerService),
			editorService: accessor.get(IEditorService),
			commandService: accessor.get(ICommandService),
			notificationService: accessor.get(INotificationService),
			notebookEditorModelResolverService: accessor.get(INotebookEditorModelResolverService),
			notebookKernelService: accessor.get(INotebookKernelService),
			fileService: accessor.get(IFileService),
			pathService: accessor.get(IPathService),
			storageService,
		});
		return;
	}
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
		storageService,
		accessor.get(IFileDialogService),
		accessor.get(IRequestService),
		accessor.get(IDatabaseConnectionsService),
		panel.apiKey,
		initialInputs,
		environments ?? panel.environments ?? runningPanelEnvironments(panel.title),
	);
}
