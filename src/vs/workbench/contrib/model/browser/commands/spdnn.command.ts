/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { SPDNN_METADATA } from '../webviews/spdnn.data.js';
import { getSpdnnHtml } from '../webviews/spdnn.template.js';

export const SPDNN_PANEL: IScaffoldPanel = {
	id: 'spdnn',
	viewType: 'pollis.spdnn',
	title: 'SPD Matrix Networks',
	data: SPDNN_METADATA.spdnn,
	html: getSpdnnHtml,
};
