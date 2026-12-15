/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { RIEMNN_METADATA } from '../webviews/riemnn.data.js';
import { getRiemnnHtml } from '../webviews/riemnn.template.js';

export const RIEMNN_PANEL: IScaffoldPanel = {
	id: 'riemnn',
	viewType: 'pollis.riemnn',
	title: 'Riemannian Neural Networks',
	data: RIEMNN_METADATA.riemnn,
	html: getRiemnnHtml,
};
