/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { Orientation } from '../../../../base/browser/ui/splitview/splitview.js';

/**
 * The views of extensions whose trees take the height of their rows and no more, by id, leaving the rest of their
 * container to the view below them: Commands, Structure and References of the LaTeX view, above its Symbols. Any other
 * view has an equal part of the height, and at least 120 pixels, however few its rows.
 */
export const CONTENT_SIZED_TREE_VIEWS: ReadonlySet<string> = new Set(['pollis.latex.commands', 'pollis.latex.structure', 'pollis.latex.references']);

/** The height of a row of a view's tree. */
const ROW_HEIGHT = 22;

/** The rows a view shows without scrolling when the views below it need the room: the most it holds on to. */
const ROWS_KEPT = 10;

/** The part of a view's pane that its size needs. */
interface IContentSizedPane {
	readonly orientation: Orientation;
	minimumBodySize: number;
	maximumBodySize: number;
}

/** Gives `pane` the height of the rows of its tree, `contentHeight`, when it is above or below others and not beside them. */
export function fitPaneToContent(pane: IContentSizedPane, contentHeight: number): void {
	if (pane.orientation !== Orientation.VERTICAL || contentHeight <= 0) {
		return;
	}
	const minimum = Math.min(contentHeight, ROWS_KEPT * ROW_HEIGHT);
	// Each is laid out as it is set, so that the least height never passes the most
	if (contentHeight > pane.maximumBodySize) {
		pane.maximumBodySize = contentHeight;
		pane.minimumBodySize = minimum;
	} else {
		pane.minimumBodySize = minimum;
		pane.maximumBodySize = contentHeight;
	}
}
