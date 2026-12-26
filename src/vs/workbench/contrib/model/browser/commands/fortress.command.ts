/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { FORTRESS_METADATA } from '../webviews/fortress.data.js';
import { getFortressHtml } from '../webviews/fortress.template.js';

/** Fortress, from Compose > Historical Languages: install Fortress with the Java it runs on, choose a program and run it. */
export const FORTRESS_PANEL: IScaffoldPanel = {
	id: 'fortress',
	viewType: 'pollis.fortress',
	title: 'Fortress',
	data: FORTRESS_METADATA.fortress,
	html: getFortressHtml,
};
