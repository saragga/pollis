/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/*
 * Panels that Pollis does not build in, made from a notebook or opened from a TOML file, made again in their tabs after
 * a reload of the window: from the TOML recorded while unsaved, or from their file once saved.
 */

import { CancellationToken } from '../../../../../base/common/cancellation.js';
import { Disposable } from '../../../../../base/common/lifecycle.js';
import { escape } from '../../../../../base/common/strings.js';
import { URI } from '../../../../../base/common/uri.js';
import { localize } from '../../../../../nls.js';
import { IFileService } from '../../../../../platform/files/common/files.js';
import { IInstantiationService } from '../../../../../platform/instantiation/common/instantiation.js';
import { IStorageService } from '../../../../../platform/storage/common/storage.js';
import { IWorkbenchContribution, registerWorkbenchContribution2, WorkbenchPhase } from '../../../../common/contributions.js';
import { ILifecycleService } from '../../../../services/lifecycle/common/lifecycle.js';
import { WebviewInput } from '../../../webviewPanel/browser/webviewEditorInput.js';
import { IWebviewWorkbenchService } from '../../../webviewPanel/browser/webviewWorkbenchService.js';
import { attachScaffoldPanel, forgetRevivable, isRevivableScaffoldInput, isScaffoldPanelInput, revivablePanelOf } from '../commands/scaffold.command.js';
import { panelFromToml } from '../commands/tomlPanel.js';

/** The page a tab shows when its panel cannot be made again: the reason, and that closing the tab forgets it. */
function revivalFailedHtml(title: string, reason: string): string {
	const message = localize('panelRevival.failed', "The panel {0} could not be opened again: {1}", title, reason);
	const close = localize('panelRevival.close', "Close the tab to forget it.");
	return `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline';">
<style>body { font-family: var(--vscode-font-family); font-size: var(--vscode-font-size); color: var(--vscode-foreground); padding: 24px; }</style>
</head><body><p>${escape(message)}</p><p>${escape(close)}</p></body></html>`;
}

class ScaffoldPanelRevival extends Disposable implements IWorkbenchContribution {
	static readonly ID = 'workbench.contrib.pollisScaffoldPanelRevival';

	constructor(
		@IWebviewWorkbenchService webviewWorkbenchService: IWebviewWorkbenchService,
		@IStorageService private readonly storageService: IStorageService,
		@IFileService private readonly fileService: IFileService,
		@ILifecycleService private readonly lifecycleService: ILifecycleService,
		@IInstantiationService private readonly instantiationService: IInstantiationService,
	) {
		super();
		this._register(webviewWorkbenchService.registerResolver({
			// An open tab of such a panel is kept when the window closes; a tab kept so is made again
			canResolve: webview => isRevivableScaffoldInput(webview) || (!isScaffoldPanelInput(webview) && revivablePanelOf(storageService, webview.viewType) !== undefined),
			resolveWebview: (webview, token) => this.revive(webview, token),
		}));
	}

	private async revive(input: WebviewInput, token: CancellationToken): Promise<void> {
		const record = revivablePanelOf(this.storageService, input.viewType);
		if (isScaffoldPanelInput(input) || !record) {
			return;
		}
		const file = record.file ? URI.parse(record.file) : undefined;
		try {
			const toml = file ? (await this.fileService.readFile(file)).value.toString() : record.toml ?? '';
			if (token.isCancellationRequested) {
				return;
			}
			const panel = panelFromToml(toml, { file, name: record.name, unsaved: !file });
			this.instantiationService.invokeFunction(accessor => attachScaffoldPanel(accessor, input, panel));
		} catch (error) {
			const reason = file && !(await this.fileService.exists(file))
				? localize('panelRevival.noFile', "its file {0} is not there.", file.fsPath)
				: error instanceof Error ? error.message : String(error);
			input.webview.setHtml(revivalFailedHtml(input.getName(), reason));
			const listener = input.webview.onDidDispose(() => {
				listener.dispose();
				if (!this.lifecycleService.willShutdown) {
					forgetRevivable(this.storageService, input.viewType);
				}
			});
		}
	}
}

registerWorkbenchContribution2(ScaffoldPanelRevival.ID, ScaffoldPanelRevival, WorkbenchPhase.BlockRestore);
