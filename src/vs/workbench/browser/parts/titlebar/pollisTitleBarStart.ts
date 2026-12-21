/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { $, addDisposableListener, append, EventHelper, EventType, isKeyboardEvent, isMouseEvent } from '../../../../base/browser/dom.js';
import { StandardKeyboardEvent } from '../../../../base/browser/keyboardEvent.js';
import { IHoverDelegate } from '../../../../base/browser/ui/hover/hoverDelegate.js';
import { renderIcon } from '../../../../base/browser/ui/iconLabel/iconLabels.js';
import { IAction, Separator, toAction } from '../../../../base/common/actions.js';
import { Codicon } from '../../../../base/common/codicons.js';
import { toErrorMessage } from '../../../../base/common/errorMessage.js';
import { KeyCode } from '../../../../base/common/keyCodes.js';
import { unmnemonicLabel } from '../../../../base/common/labels.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { Schemas } from '../../../../base/common/network.js';
import { isMacintosh } from '../../../../base/common/platform.js';
import { extUri } from '../../../../base/common/resources.js';
import { ThemeIcon } from '../../../../base/common/themables.js';
import { URI } from '../../../../base/common/uri.js';
import { localize } from '../../../../nls.js';
import { getFlatContextMenuActions } from '../../../../platform/actions/browser/menuEntryActionViewItem.js';
import { IMenuService, MenuId, MenuRegistry } from '../../../../platform/actions/common/actions.js';
import { BrowserViewCommandId } from '../../../../platform/browserView/common/browserView.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { IContextKeyService } from '../../../../platform/contextkey/common/contextkey.js';
import { IContextMenuService } from '../../../../platform/contextview/browser/contextView.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { IHoverService } from '../../../../platform/hover/browser/hover.js';
import { ILabelService, Verbosity } from '../../../../platform/label/common/label.js';
import { INotificationService } from '../../../../platform/notification/common/notification.js';
import { IWindowOpenable } from '../../../../platform/window/common/window.js';
import { IWorkspaceContextService } from '../../../../platform/workspace/common/workspace.js';
import { IRecentFolder, IRecentWorkspace, isRecentFolder, IWorkspacesService } from '../../../../platform/workspaces/common/workspaces.js';
import { EditorResourceAccessor } from '../../../common/editor.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { IHistoryService } from '../../../services/history/common/history.js';
import { IHostService } from '../../../services/host/browser/host.js';

/**
 * Pollis: the New, Open and Browser buttons at the left of the title bar, after the macOS window buttons. They replace
 * the Start section of the Welcome page and, unlike Positron, share the title bar instead of adding a second strip.
 * The dialogs of Open, which start in the Pollis Cabinet, are contributed to this menu by pollisCabinet.contribution.ts.
 */
export const TitleBarOpenMenu = new MenuId('PollisTitleBarOpen');

/** The dialogs of Open, starting in the Pollis Cabinet, registered by pollisCabinet.contribution.ts. */
const OPEN_FILE_FOLDER_COMMAND = 'pollis.titleBar.openFileFolder';
const OPEN_FILE_COMMAND = 'pollis.titleBar.openFile';

/** The recent folders, and the recent files, Open lists of each. */
const RECENT_ENTRIES = 5;

MenuRegistry.appendMenuItem(TitleBarOpenMenu, { command: { id: 'workbench.action.clearRecentFiles', title: localize('pollis.clearRecent', "Clear Recently Opened") }, group: '9_recent', order: 1 });

/**
 * Pollis: renders the buttons. New lists the kinds of file of File > New File...; Open opens the dialog for a file or a
 * folder (a file outside macOS) in the Pollis Cabinet, or in the user's home folder when there is none, and its chevron
 * lists Folder..., the recent folders that still exist and are not open here, the files last opened in this window, and
 * Clear Recently Opened; Browser opens the integrated browser.
 */
export class PollisTitleBarStart extends Disposable {

	constructor(
		parent: HTMLElement,
		hoverDelegate: IHoverDelegate,
		@IMenuService private readonly menuService: IMenuService,
		@IContextKeyService private readonly contextKeyService: IContextKeyService,
		@IContextMenuService private readonly contextMenuService: IContextMenuService,
		@IHoverService hoverService: IHoverService,
		@ICommandService private readonly commandService: ICommandService,
		@IWorkspacesService private readonly workspacesService: IWorkspacesService,
		@IWorkspaceContextService private readonly contextService: IWorkspaceContextService,
		@IHistoryService private readonly historyService: IHistoryService,
		@IEditorService private readonly editorService: IEditorService,
		@IFileService private readonly fileService: IFileService,
		@ILabelService private readonly labelService: ILabelService,
		@IHostService private readonly hostService: IHostService,
		@INotificationService private readonly notificationService: INotificationService,
	) {
		super();

		const container = append(parent, $('div.pollis-titlebar-start'));
		this.createButton(container, hoverDelegate, hoverService, Codicon.newFile, localize('pollis.new', "New"), {
			menu: { run: async () => this.newActions(), tooltip: localize('pollis.newTooltip', "New File") },
		});
		this.createButton(container, hoverDelegate, hoverService, Codicon.folderOpened, localize('pollis.openButton', "Open"), {
			run: { run: () => this.commandService.executeCommand(isMacintosh ? OPEN_FILE_FOLDER_COMMAND : OPEN_FILE_COMMAND), tooltip: localize('pollis.openTooltip', "Opens the Pollis Cabinet or the User Folder") },
			menu: { run: () => this.openActions(), tooltip: localize('pollis.openMenuTooltip', "Recent Folders and Files") },
		});
		this.createButton(container, hoverDelegate, hoverService, Codicon.globe, localize('pollis.browser', "Browser"), {
			run: { run: () => this.commandService.executeCommand(BrowserViewCommandId.Open), tooltip: localize('pollis.browserTooltip', "Open the Integrated Browser") },
		});
	}

	/** The kinds of file of New File... (MenuId.NewFile), the same as the File menu's, in its groups, by their short titles: Julia Script, not New Julia Script, and LaTeX Document opening into its kinds. */
	private newActions(): IAction[] {
		return getFlatContextMenuActions(this.menuService.getMenuActions(MenuId.NewFile, this.contextKeyService, { renderShortTitle: true }));
	}

	/** The dialogs, the recent folders and workspaces, the recent files, then Clear Recently Opened, each group set apart. */
	private async openActions(): Promise<IAction[]> {
		const groups = this.menuService.getMenuActions(TitleBarOpenMenu, this.contextKeyService);
		const dialogs = groups.filter(([group]) => group !== '9_recent').flatMap(([, actions]) => actions);
		const more = groups.filter(([group]) => group === '9_recent').flatMap(([, actions]) => actions);
		const [folders, files] = await Promise.all([this.recentFolderActions(), this.recentFileActions()]);
		return [dialogs, folders, files, more]
			.filter(actions => actions.length)
			.flatMap((actions, index) => index ? [new Separator(), ...actions] : [...actions]);
	}

	/** The folders and workspaces last opened that still exist and are not open in this window, the most recent first. */
	private async recentFolderActions(): Promise<IAction[]> {
		const open = this.contextService.getWorkspace();
		const isOpen = (uri: URI) => open.folders.some(folder => extUri.isEqual(folder.uri, uri)) || (!!open.configuration && extUri.isEqual(open.configuration, uri));
		const recent = (await this.workspacesService.getRecentlyOpened()).workspaces
			.filter(entry => !isOpen(isRecentFolder(entry) ? entry.folderUri : entry.workspace.configPath));
		const kept: IAction[] = [];
		for (const entry of recent) {
			if (kept.length === RECENT_ENTRIES) {
				break;
			}
			if (await this.exists(isRecentFolder(entry) ? entry.folderUri : entry.workspace.configPath)) {
				kept.push(this.recentFolderAction(entry));
			}
		}
		return kept;
	}

	/** The files last opened in this window's editors (Go > Back's history), that still exist, the most recent first. */
	private async recentFileActions(): Promise<IAction[]> {
		const seen: URI[] = [];
		for (const editor of this.historyService.getHistory()) {
			const uri = EditorResourceAccessor.getOriginalUri(editor);
			if (uri && (uri.scheme === Schemas.file || uri.scheme === Schemas.vscodeRemote) && !seen.some(other => extUri.isEqual(other, uri))) {
				seen.push(uri);
			}
		}
		const kept: IAction[] = [];
		for (const uri of seen) {
			if (kept.length === RECENT_ENTRIES) {
				break;
			}
			if (await this.exists(uri)) {
				kept.push(toAction({
					id: 'pollis.openRecentFile',
					label: unmnemonicLabel(this.labelService.getUriLabel(uri, { relative: true })),
					tooltip: this.labelService.getUriLabel(uri),
					run: () => this.editorService.openEditor({ resource: uri }),
				}));
			}
		}
		return kept;
	}

	private async exists(uri: URI): Promise<boolean> {
		try {
			return await this.fileService.exists(uri);
		} catch {
			return false;
		}
	}

	/** A recent folder or workspace, opened as File > Open Recent opens it: Cmd (Ctrl) or Alt (Shift) opens it in a new window. */
	private recentFolderAction(recent: IRecentFolder | IRecentWorkspace): IAction {
		let label: string;
		let openable: IWindowOpenable;
		if (isRecentFolder(recent)) {
			label = recent.label || this.labelService.getWorkspaceLabel(recent.folderUri, { verbose: Verbosity.LONG });
			openable = { folderUri: recent.folderUri };
		} else {
			label = recent.label || this.labelService.getWorkspaceLabel(recent.workspace, { verbose: Verbosity.LONG });
			openable = { workspaceUri: recent.workspace.configPath };
		}
		return toAction({
			id: 'pollis.openRecentFolder',
			label: unmnemonicLabel(label),
			run: (event?: unknown) => {
				const keys = isMouseEvent(event) || isKeyboardEvent(event) ? event : undefined;
				const newWindow = !!keys && (isMacintosh ? keys.metaKey || keys.altKey : keys.ctrlKey || keys.shiftKey);
				return this.hostService.openWindow([openable], { forceNewWindow: newWindow, remoteAuthority: recent.remoteAuthority || null });
			},
		});
	}

	/**
	 * A button of the title bar. With `run` alone, a click anywhere on it runs it; with `menu` alone, a click anywhere
	 * on it opens the menu below it, a chevron after its label; with both, the icon and label run `run` and the chevron,
	 * a part of its own, opens the menu. A failure is shown as an error.
	 */
	private createButton(container: HTMLElement, hoverDelegate: IHoverDelegate, hoverService: IHoverService, icon: ThemeIcon, label: string, act: { readonly run?: ITitleBarAct<unknown>; readonly menu?: ITitleBarAct<IAction[]> }): void {
		const button = append(container, $('div.pollis-titlebar-start-button'));
		const main = append(button, $('a.pollis-titlebar-start-part', { role: 'button', tabIndex: 0 }));
		append(main, renderIcon(icon));
		append(main, $('span.label', {}, label));
		const split = !!act.run && !!act.menu;
		const chevronPart = act.menu ? (split ? append(button, $('a.pollis-titlebar-start-part.chevron-part', { role: 'button', tabIndex: 0 })) : main) : undefined;
		if (chevronPart) {
			append(chevronPart, renderIcon(Codicon.chevronDown)).classList.add('chevron');
		}

		const failed = (error: unknown) => this.notificationService.error(localize('pollis.titleBarFailed', "{0}: {1}", label, toErrorMessage(error)));
		const showMenu = async (menu: ITitleBarAct<IAction[]>, anchor: HTMLElement) => {
			try {
				const actions = await menu.run();
				this.contextMenuService.showContextMenu({ getAnchor: () => anchor, getActions: () => actions });
			} catch (error) {
				failed(error);
			}
		};
		const run = async (what: ITitleBarAct<unknown>) => {
			try {
				await what.run();
			} catch (error) {
				failed(error);
			}
		};
		const wire = (part: HTMLElement, what: ITitleBarAct<unknown>, perform: () => Promise<void>, isMenu: boolean) => {
			part.setAttribute('aria-label', what.tooltip);
			if (isMenu) {
				part.setAttribute('aria-haspopup', 'menu');
			}
			this._register(hoverService.setupManagedHover(hoverDelegate, part, what.tooltip));
			this._register(addDisposableListener(part, EventType.CLICK, e => {
				EventHelper.stop(e, true);
				void perform();
			}));
			this._register(addDisposableListener(part, EventType.KEY_DOWN, e => {
				const event = new StandardKeyboardEvent(e);
				if (event.equals(KeyCode.Enter) || event.equals(KeyCode.Space)) {
					EventHelper.stop(e, true);
					void perform();
				}
			}));
		};
		if (act.run) {
			const what = act.run;
			wire(main, what, () => run(what), false);
		}
		if (act.menu && chevronPart) {
			const menu = act.menu;
			wire(chevronPart, menu, () => showMenu(menu, button), true);
		}
	}
}

/** What a part of a title bar button does, and its tooltip. */
interface ITitleBarAct<T> {
	readonly run: () => Promise<T>;
	readonly tooltip: string;
}
