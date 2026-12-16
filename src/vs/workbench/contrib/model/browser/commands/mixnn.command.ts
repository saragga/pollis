/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { MIXNN_METADATA } from '../webviews/mixnn.data.js';
import { getMixnnHtml } from '../webviews/mixnn.template.js';

export const MIXNN_PANEL: IScaffoldPanel = {
	id: 'mixnn',
	viewType: 'pollis.mixnn',
	title: 'Mixed-Curvature Networks',
	data: MIXNN_METADATA.mixnn,
	html: getMixnnHtml,
};
