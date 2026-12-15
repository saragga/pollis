/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { HYPNN_METADATA } from '../webviews/hypnn.data.js';
import { getHypnnHtml } from '../webviews/hypnn.template.js';

export const HYPNN_PANEL: IScaffoldPanel = {
	id: 'hypnn',
	viewType: 'pollis.hypnn',
	title: 'Hyperbolic Networks',
	data: HYPNN_METADATA.hypnn,
	html: getHypnnHtml,
};
