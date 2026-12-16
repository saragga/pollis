/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { disposableTimeout } from '../../../../../base/common/async.js';
import { Event } from '../../../../../base/common/event.js';
import { DisposableStore } from '../../../../../base/common/lifecycle.js';
import { IStorageService, StorageScope, StorageTarget } from '../../../../../platform/storage/common/storage.js';

/** Where the bar on the right edge of a page stands, its distance from the top of the view, kept for every page. */
const FLOAT_BAR_TOP_KEY = 'pollis.panels.floatBarTop';

/** The pages wired already: a page with a Julia Environment line of its own may also have the handlers of a scaffold page. */
const wiredWebviews = new WeakSet<object>();

/** A message of a page, as the bar reads it: its command, and where the bar was moved to. */
function isFloatBarMessage(message: unknown): message is { readonly command?: unknown; readonly top?: unknown } {
	return typeof message === 'object' && message !== null;
}

/**
 * The bar on the right edge of a page with a Julia Environment line, whose icons are those of the line: sends it where
 * it stood when it was last moved, on any page, and keeps where it is moved to.
 */
export function createFloatBarWiring(webview: { postMessage(message: unknown): void; readonly onMessage: Event<{ readonly message: unknown }> }, disposables: DisposableStore, storageService: IStorageService): void {
	if (wiredWebviews.has(webview)) {
		return;
	}
	wiredWebviews.add(webview);
	const top = storageService.getNumber(FLOAT_BAR_TOP_KEY, StorageScope.PROFILE);
	if (top !== undefined) {
		disposables.add(disposableTimeout(() => webview.postMessage({ command: 'floatBarTop', top }), 0));
	}
	disposables.add(webview.onMessage(({ message }) => {
		if (isFloatBarMessage(message) && message.command === 'saveFloatBarTop' && typeof message.top === 'number' && Number.isFinite(message.top)) {
			storageService.store(FLOAT_BAR_TOP_KEY, Math.round(message.top), StorageScope.PROFILE, StorageTarget.MACHINE);
		}
	}));
}
