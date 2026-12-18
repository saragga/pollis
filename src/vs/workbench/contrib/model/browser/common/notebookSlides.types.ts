/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanelData } from './model.types.js';

/** Compose > Reports > Make Slides from a Notebook, a page in the Minimal style of the scaffold (notebookReportsPage.ts). */
export interface INotebookSlidesMetadata {
	readonly notebookSlides: IScaffoldPanelData;
}
