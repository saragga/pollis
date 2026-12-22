/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { disposableTimeout } from '../../../../../base/common/async.js';
import { Emitter, Event } from '../../../../../base/common/event.js';
import { DisposableStore } from '../../../../../base/common/lifecycle.js';
import { ICommandService } from '../../../../../platform/commands/common/commands.js';
import { IStorageService, StorageScope, StorageTarget } from '../../../../../platform/storage/common/storage.js';
import type { IJuliaEnvironmentRequest } from './model.handler.js';

/** Where the bar on the right edge of a page stands, its distance from the top of the view, kept for every page. */
const FLOAT_BAR_TOP_KEY = 'pollis.panels.floatBarTop';

/**
 * The command by which the Terminal icon of the bar shows the Julia REPL, started in the environment it is given when it
 * is not running, or hides the terminal while it is shown (floatBarTerminal.contribution.ts).
 */
export const FLOAT_BAR_TERMINAL_COMMAND_ID = '_pollis.floatBar.toggleTerminal';

/** Whether the terminal is shown, as floatBarTerminal.contribution.ts follows it, for the Terminal icon of every bar. */
let terminalShown = false;
const terminalShownEmitter = new Emitter<boolean>();

/** Note whether the terminal is shown, which the Terminal icon of every bar shows. */
export function noteTerminalShown(shown: boolean): void {
	if (shown !== terminalShown) {
		terminalShown = shown;
		terminalShownEmitter.fire(shown);
	}
}

/** The pages wired already: a page with a Julia Environment line of its own may also have the handlers of a scaffold page. */
const wiredWebviews = new WeakSet<object>();

/** A message of a page, as the bar reads it: its command, and where the bar was moved to. */
function isFloatBarMessage(message: unknown): message is { readonly command?: unknown; readonly top?: unknown } {
	return typeof message === 'object' && message !== null;
}

/**
 * The bar on the right edge of a page: sends it where it stood when it was last moved, on any page, and keeps where it
 * is moved to; and its Terminal icon, highlighted while the terminal is shown, which shows the Julia REPL, started in
 * the page's Julia environment (`environment`) when it is not running, or hides the terminal.
 */
export function createFloatBarWiring(
	webview: { postMessage(message: unknown): void; readonly onMessage: Event<{ readonly message: unknown }> },
	disposables: DisposableStore,
	storageService: IStorageService,
	commandService: ICommandService,
	environment?: () => IJuliaEnvironmentRequest,
): void {
	if (wiredWebviews.has(webview)) {
		return;
	}
	wiredWebviews.add(webview);
	const top = storageService.getNumber(FLOAT_BAR_TOP_KEY, StorageScope.PROFILE);
	if (top !== undefined) {
		disposables.add(disposableTimeout(() => webview.postMessage({ command: 'floatBarTop', top }), 0));
	}
	const postTerminal = () => webview.postMessage({ command: 'floatBarTerminal', shown: terminalShown });
	disposables.add(disposableTimeout(postTerminal, 0));
	disposables.add(terminalShownEmitter.event(postTerminal));
	disposables.add(webview.onMessage(({ message }) => {
		if (!isFloatBarMessage(message)) {
			return;
		}
		if (message.command === 'saveFloatBarTop' && typeof message.top === 'number' && Number.isFinite(message.top)) {
			storageService.store(FLOAT_BAR_TOP_KEY, Math.round(message.top), StorageScope.PROFILE, StorageTarget.MACHINE);
		}
		if (message.command === 'toggleFloatBarTerminal') {
			void commandService.executeCommand(FLOAT_BAR_TERMINAL_COMMAND_ID, environment?.());
		}
	}));
}
