/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { Emitter, Event } from '../../../../base/common/event.js';

/** The view container of Extensions, which a View never hides: uninstalling a toolbox is the way out of its View. */
export const EXTENSIONS_VIEW_CONTAINER_ID = 'workbench.view.extensions';

/**
 * Holds the side bar view containers that the active Pollis View hides. A hidden container has
 * no icon in the activity bar or the secondary side bar, and its views are not shown.
 */
class SideBarViewFilterImpl {

	private _hidden: ReadonlySet<string> = new Set();

	private readonly _onDidChange = new Emitter<void>();
	readonly onDidChange: Event<void> = this._onDidChange.event;

	/**
	 * Sets the view containers to hide; the Extensions container is never hidden.
	 */
	set(hidden: ReadonlySet<string>): void {
		const next = new Set([...hidden].filter(id => id !== EXTENSIONS_VIEW_CONTAINER_ID));
		if (next.size === this._hidden.size && [...next].every(id => this._hidden.has(id))) {
			return;
		}
		this._hidden = next;
		this._onDidChange.fire();
	}

	/**
	 * Whether the active View hides a view container.
	 */
	isHidden(viewContainerId: string): boolean {
		return this._hidden.has(viewContainerId);
	}
}

export const SideBarViewFilter = new SideBarViewFilterImpl();
