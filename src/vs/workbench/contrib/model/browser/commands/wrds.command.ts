/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { WRDS_METADATA } from '../webviews/wrds.data.js';
import { getWrdsHtml } from '../webviews/wrds.template.js';

/** Wharton Research Data Services (WRDS), from Explore > Access Data Libraries: connect, choose, extract and merge, with LibPQ.jl in the Julia REPL. */
export const WRDS_PANEL: IScaffoldPanel = {
	id: 'wrds',
	viewType: 'pollis.wrds',
	title: 'Wharton Research Data Services (WRDS)',
	data: WRDS_METADATA.wrds,
	html: getWrdsHtml,
};
