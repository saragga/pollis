/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { ROTNN_METADATA } from '../webviews/rotnn.data.js';
import { getRotnnHtml } from '../webviews/rotnn.template.js';

export const ROTNN_PANEL: IScaffoldPanel = {
	id: 'rotnn',
	viewType: 'pollis.rotnn',
	title: 'Rigid Motion Networks (SO(3) and SE(3))',
	data: ROTNN_METADATA.rotnn,
	html: getRotnnHtml,
};
