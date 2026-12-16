/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { MANFLOW_METADATA } from '../webviews/manflow.data.js';
import { getManflowHtml } from '../webviews/manflow.template.js';

export const MANFLOW_PANEL: IScaffoldPanel = {
	id: 'manflow',
	viewType: 'pollis.manflow',
	title: 'Flows on Manifolds',
	data: MANFLOW_METADATA.manflow,
	html: getManflowHtml,
};
